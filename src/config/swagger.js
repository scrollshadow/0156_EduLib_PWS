'use strict';

const fs = require('fs');
const path = require('path');
const express = require('express');
const swaggerJsdoc = require('swagger-jsdoc');

const SWAGGER_UI_CDN = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.18.2';
const OPENAPI_PATHS_FILE = path.resolve(__dirname, '../../docs/openapi.json');

const baseDefinition = {
  openapi: '3.0.3',
  info: {
    title: 'EduLib — REST API Perpustakaan Pendidikan',
    version: '1.0.0',
    description: [
      'REST API Sistem Manajemen Data Perpustakaan Pendidikan (**EduLib**) — Final Project Pengembangan Web Service (NIM `0156`).',
      '',
      '### Panduan Autentikasi Cepat di Swagger UI',
      '1. Jalankan `POST /auth/login` (atau `POST /auth/register`) untuk mendapatkan `accessToken`.',
      '2. Klik tombol **Authorize** di kanan atas, masukkan nilai `accessToken` saja (tanpa awalan `Bearer `), lalu klik **Authorize**.',
      '3. Uji endpoint terproteksi sesuai peran RBAC (`admin`, `pustakawan`, `anggota`).',
    ].join('\n'),
    contact: {
      name: 'scrollshadow (NIM 0156)',
      url: 'https://github.com/scrollshadow/0156_EduLib_PWS',
    },
    license: { name: 'MIT' },
  },
  servers: [
    {
      url: '/api/v1',
      description: 'Server aktif (relatif — otomatis mengikuti localhost / Vercel / domain VPS)',
    },
  ],
  tags: [
    { name: 'Health', description: 'Status kesehatan API' },
    { name: 'Auth', description: 'Registrasi, login, refresh token rotation, logout revocation, dan profil' },
    { name: 'Books', description: 'CRUDS katalog buku, pencarian multi-field, dan upload cover' },
    { name: 'Authors', description: 'CRUDS penulis dan daftar buku per penulis' },
    { name: 'Categories', description: 'CRUDS kategori dan daftar buku per kategori (Many-to-Many)' },
    { name: 'Loans', description: 'CRUDS peminjaman, transaksi stok atomik, pengembalian, dan denda otomatis' },
    { name: 'Reviews', description: 'CRUDS ulasan buku dan agregasi rata-rata rating' },
    { name: 'Users', description: 'CRUDS manajemen pengguna & peran (Admin / Pustakawan)' },
    { name: 'Chatbot AI', description: 'Asisten AI EduBot terhubung langsung ke database buku untuk rekomendasi personal' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Masukkan JWT Access Token dari endpoint POST /auth/login (tanpa prefix "Bearer ").',
      },
    },
    schemas: {
      PaginationMeta: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 10 },
          total: { type: 'integer', example: 25 },
          totalPages: { type: 'integer', example: 3 },
          hasNextPage: { type: 'boolean', example: true },
          hasPrevPage: { type: 'boolean', example: false },
        },
      },
      ValidationErrorItem: {
        type: 'object',
        properties: {
          location: { type: 'string', example: 'body' },
          field: { type: 'string', example: 'email' },
          message: { type: 'string', example: 'email must be a valid email' },
        },
      },
      ErrorResponse: {
        type: 'object',
        required: ['success', 'message'],
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Terjadi kesalahan pada permintaan' },
          errors: {
            type: 'array',
            items: { $ref: '#/components/schemas/ValidationErrorItem' },
          },
        },
      },
    },
    responses: {
      BadRequest: {
        description: '400 Bad Request — input atau parameter tidak valid',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
            example: {
              success: false,
              message: 'Validasi input gagal',
              errors: [{ location: 'body', field: 'email', message: 'email must be a valid email' }],
            },
          },
        },
      },
      Unauthorized: {
        description: '401 Unauthorized — token tidak ada, format salah, kedaluwarsa, atau sudah dicabut',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
            example: {
              success: false,
              message: 'Access token tidak valid atau sudah kedaluwarsa',
            },
          },
        },
      },
      Forbidden: {
        description: '403 Forbidden — peran tidak memiliki izin atau bukan pemilik resource',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
            example: {
              success: false,
              message: "Akses ditolak: peran 'anggota' tidak memiliki izin untuk aksi ini",
            },
          },
        },
      },
      NotFound: {
        description: '404 Not Found — resource tidak ditemukan',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
            example: {
              success: false,
              message: 'Resource tidak ditemukan',
            },
          },
        },
      },
      Conflict: {
        description: '409 Conflict — data duplikat, stok habis, atau melanggar relasi',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
            example: {
              success: false,
              message: 'Data bentrok dengan data yang sudah ada',
            },
          },
        },
      },
      TooManyRequests: {
        description: '429 Too Many Requests — melebihi batas rate limit',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
            example: {
              success: false,
              message: 'Terlalu banyak permintaan, silakan coba lagi beberapa saat lagi',
            },
          },
        },
      },
      InternalError: {
        description: '500 Internal Server Error',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
            example: {
              success: false,
              message: 'Terjadi kesalahan pada server',
            },
          },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Cek status kesehatan API',
        security: [],
        responses: {
          200: {
            description: 'API berjalan normal',
            content: {
              'application/json': {
                example: {
                  success: true,
                  message: 'EduLib API sehat',
                  data: { status: 'ok', environment: 'production', uptime: 120 },
                },
              },
            },
          },
        },
      },
    },
  },
};

function buildSwaggerSpec() {
  const jsdocSpec = swaggerJsdoc({
    definition: baseDefinition,
    apis: [],
  });

  if (fs.existsSync(OPENAPI_PATHS_FILE)) {
    const externalDoc = JSON.parse(fs.readFileSync(OPENAPI_PATHS_FILE, 'utf8'));
    return {
      ...jsdocSpec,
      components: {
        ...jsdocSpec.components,
        schemas: {
          ...jsdocSpec.components.schemas,
          ...(externalDoc.components?.schemas || {}),
        },
        responses: {
          ...jsdocSpec.components.responses,
          ...(externalDoc.components?.responses || {}),
        },
        parameters: {
          ...(externalDoc.components?.parameters || {}),
        },
      },
      paths: {
        ...jsdocSpec.paths,
        ...(externalDoc.paths || {}),
      },
    };
  }

  return jsdocSpec;
}

function createSwaggerRouter() {
  const router = express.Router();
  const spec = buildSwaggerSpec();

  router.get('/openapi.json', (req, res) => {
    res.status(200).json(spec);
  });

  // Menggunakan aset Swagger UI dari jsDelivr CDN agar selalu berjalan mulus di Vercel serverless.
  router.get(['/api-docs', '/api-docs/'], (req, res) => {
    res.type('html').send(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>EduLib API — Swagger UI</title>
  <link rel="stylesheet" href="${SWAGGER_UI_CDN}/swagger-ui.css">
  <style>
    body { margin: 0; background: #fafafa; }
    .swagger-ui .topbar { background-color: #1e3a5f; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="${SWAGGER_UI_CDN}/swagger-ui-bundle.js"></script>
  <script src="${SWAGGER_UI_CDN}/swagger-ui-standalone-preset.js"></script>
  <script>
    window.onload = function () {
      window.ui = SwaggerUIBundle({
        url: '/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        persistAuthorization: true,
        displayRequestDuration: true,
        validatorUrl: null,
        presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
        layout: 'StandaloneLayout'
      });
    };
  </script>
</body>
</html>`);
  });

  return router;
}

module.exports = {
  buildSwaggerSpec,
  createSwaggerRouter,
};

'use strict';

const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const env = require('./env');
const { ServiceUnavailableError } = require('../utils/AppError');

const EXTENSION_BY_MIME = Object.freeze({
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
});

let cachedClient = null;

function isSupabaseConfigured() {
  return Boolean(env.supabase.url && env.supabase.serviceKey);
}

function getSupabaseClient() {
  if (!isSupabaseConfigured()) {
    throw new ServiceUnavailableError(
      'Supabase Storage belum dikonfigurasi (isi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY)'
    );
  }
  if (!cachedClient) {
    cachedClient = createClient(env.supabase.url, env.supabase.serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedClient;
}

/**
 * Mengunggah buffer gambar cover buku ke bucket Supabase Storage dan
 * mengembalikan public URL.
 */
async function uploadBookCover({ bookId, buffer, mimetype }) {
  const client = getSupabaseClient();
  const ext = EXTENSION_BY_MIME[mimetype] || 'jpg';
  const rand = crypto.randomBytes(6).toString('hex');
  const objectPath = `books/book-${bookId}-${Date.now()}-${rand}.${ext}`;

  const { error: uploadError } = await client.storage
    .from(env.supabase.bucket)
    .upload(objectPath, buffer, {
      contentType: mimetype,
      upsert: false,
    });

  if (uploadError) {
    throw new ServiceUnavailableError(`Gagal mengunggah cover ke Supabase Storage: ${uploadError.message}`);
  }

  const { data } = client.storage.from(env.supabase.bucket).getPublicUrl(objectPath);

  return {
    path: objectPath,
    publicUrl: data.publicUrl,
  };
}

module.exports = {
  EXTENSION_BY_MIME,
  isSupabaseConfigured,
  getSupabaseClient,
  uploadBookCover,
};

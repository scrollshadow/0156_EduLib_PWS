'use strict';

/**
 * Konfigurasi PM2 Process Manager untuk VPS produksi EduLib.
 *
 * Menjalankan:
 *   pm2 start deploy/ecosystem.config.js --env production
 *   pm2 save
 *   pm2 startup
 */
module.exports = {
  apps: [
    {
      name: 'edulib-api-gateway',
      script: 'server.js',
      instances: 'max', // cluster mode memanfaatkan semua core CPU VPS
      exec_mode: 'cluster',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      min_uptime: '10s',
      max_restarts: 10,
      kill_timeout: 5000,
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      out_file: './logs/pm2-out.log',
      error_file: './logs/pm2-error.log',
      env: {
        NODE_ENV: 'development',
        PORT: 3000,
        SERVER_MODE: 'gateway',
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
        SERVER_MODE: 'gateway',
      },
    },
    {
      // Opsional: jalankan backend terpisah pada port privat (mis. hanya dapat diakses lewat Tailscale)
      // lalu arahkan GATEWAY_UPSTREAM_URL=http://<TAILSCALE_IP>:4000 pada instance gateway.
      name: 'edulib-backend-private',
      script: 'server.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      merge_logs: true,
      out_file: './logs/backend-out.log',
      error_file: './logs/backend-error.log',
      env_production: {
        NODE_ENV: 'production',
        PORT: 4000,
        SERVER_MODE: 'backend',
      },
    },
  ],
};

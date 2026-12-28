'use strict';

process.env.NODE_ENV = 'test';
process.env.DB_SYNC = 'true';
process.env.BCRYPT_SALT_ROUNDS = '4';
process.env.JWT_ACCESS_SECRET = 'edulib-jest-access-secret-key-0156';
process.env.JWT_REFRESH_SECRET = 'edulib-jest-refresh-secret-key-0156';
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.JWT_REFRESH_EXPIRES_DAYS = '7';
process.env.RATE_LIMIT_MAX = '5000';
process.env.AUTH_RATE_LIMIT_MAX = '5000';
process.env.CHAT_RATE_LIMIT_MAX = '5000';
process.env.GATEWAY_RATE_LIMIT_MAX = '5000';
process.env.LOAN_FINE_PER_DAY = '1000';
process.env.LOAN_MAX_ACTIVE = '3';
process.env.SUPABASE_URL = '';
process.env.SUPABASE_SERVICE_ROLE_KEY = '';
process.env.GEMINI_API_KEY = '';
process.env.OPENAI_API_KEY = '';

const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  PORT: parseInt(process.env.PORT || '5000', 10),

  DB: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'jaykisan',
    connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10),
    url: process.env.DATABASE_URL || process.env.MYSQL_URL || null,
    ssl: process.env.DB_SSL === 'true' || process.env.DB_SSL === '1' ? { rejectUnauthorized: false } : null,
  },


  JWT: {
    secret: (() => {
      const secret = process.env.JWT_SECRET;
      if (!secret) {
        if (process.env.NODE_ENV === 'production') {
          throw new Error('FATAL: JWT_SECRET environment variable must be configured in production.');
        }
        return 'dev_secret_jaykisan_secure_token_key_2026';
      }
      if (process.env.NODE_ENV === 'production' && secret.length < 32) {
        throw new Error('FATAL: JWT_SECRET must be at least 32 characters in production.');
      }
      return secret;
    })(),
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },

  CORS: {
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
      : ['http://127.0.0.1:5173', 'http://localhost:5173', 'http://127.0.0.1:4173', 'http://localhost:4173'],
  },

  RATE_LIMIT: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 minutes
    maxAttempts: parseInt(process.env.RATE_LIMIT_MAX_ATTEMPTS || '100', 10), // per IP
  },
};

module.exports = env;

const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';

// The fallback secrets below are public (they're in this repo), so a production
// server must never start with them: anyone could sign their own admin tokens.
if (nodeEnv === 'production') {
  const missing = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'].filter(
    (key) => !process.env[key] || process.env[key].length < 32
  );
  if (missing.length > 0) {
    throw new Error(`Set ${missing.join(' and ')} (at least 32 characters) before starting in production.`);
  }
}

module.exports = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv,
  mongoUri: process.env.MONGO_URI || '',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'neerlink_dev_access_secret',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'neerlink_dev_refresh_secret',
  jwtAccessExpires: process.env.JWT_ACCESS_EXPIRES || '15m',
  jwtRefreshExpires: process.env.JWT_REFRESH_EXPIRES || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'no-reply@neerlink.in',
  },
};

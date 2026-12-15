const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const path = require('path');

const env = require('./config/env');
const ApiError = require('./utils/ApiError');
const mongoSanitize = require('./middleware/sanitize');
const { apiLimiter } = require('./middleware/rateLimiters');
const errorHandler = require('./middleware/errorHandler');
const { sendSuccess } = require('./utils/apiResponse');

const authRoutes = require('./routes/auth.routes');
const zoneRoutes = require('./routes/zone.routes');
const supplierRoutes = require('./routes/supplier.routes');
const listingRoutes = require('./routes/listing.routes');
const orderRoutes = require('./routes/order.routes');
const qualityRoutes = require('./routes/quality.routes');
const reviewRoutes = require('./routes/review.routes');
const complaintRoutes = require('./routes/complaint.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const adminRoutes = require('./routes/admin.routes');
const notificationRoutes = require('./routes/notification.routes');

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const normalizeOrigin = (origin) => (origin ? origin.trim().replace(/\/+$/, '') : '');

const allowedOrigins = Array.from(
  new Set([
    ...env.clientUrl
      .split(',')
      .map(normalizeOrigin)
      .filter(Boolean),
    'https://neerlink-client.vercel.app',
  ])
);

const vercelPreviewRegex = /^https:\/\/neerlink-client(-[a-z0-9-]+)?\.vercel\.app$/;

const corsOptions = {
  origin: (origin, callback) => {
    const cleanOrigin = normalizeOrigin(origin);
    if (
      !cleanOrigin ||
      allowedOrigins.includes(cleanOrigin) ||
      vercelPreviewRegex.test(cleanOrigin) ||
      env.nodeEnv === 'test'
    ) {
      return callback(null, true);
    }
    return callback(new ApiError(403, `Not allowed by CORS: ${cleanOrigin}`));
  },
  credentials: true,
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());
app.use(mongoSanitize);

if (env.nodeEnv !== 'test') {
  app.use('/api/v1', apiLimiter);
}

app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

const readiness = require('./services/readiness');
const mongoose = require('mongoose');
app.get('/api/v1/ready', readiness(mongoose.connection));

app.get('/api/v1/health', (req, res) => {
  return sendSuccess(res, {
    message: 'NeerLink API is healthy',
    data: { status: 'ok', timestamp: new Date().toISOString() },
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/zones', zoneRoutes);
app.use('/api/v1/suppliers', supplierRoutes);
app.use('/api/v1/listings', listingRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1', qualityRoutes);
app.use('/api/v1/reviews', reviewRoutes);
app.use('/api/v1/complaints', complaintRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/notifications', notificationRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    data: null,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use(errorHandler);

module.exports = app;

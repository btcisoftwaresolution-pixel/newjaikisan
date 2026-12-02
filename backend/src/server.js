const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const logger = require('./utils/logger');
const errorHandler = require('./middleware/errorHandler');
const { createRateLimiter } = require('./middleware/rateLimiter');

const app = express();

// Security HTTP headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }, // Allows PDF and image asset access
  })
);

// CORS configuration with whitelisting (always allow same-host requests)
function isSameHostOrigin(origin, req) {
  try {
    const originHost = new URL(origin).host;
    const forwardedHost = req.headers['x-forwarded-host'];
    const requestHosts = [
      req.headers.host,
      ...(forwardedHost ? forwardedHost.split(',').map((h) => h.trim()) : []),
    ].filter(Boolean);
    return requestHosts.includes(originHost);
  } catch {
    return false;
  }
}

app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    const isAllowed =
      !origin ||
      !env.isProduction ||
      env.CORS.origin.includes(origin) ||
      isSameHostOrigin(origin, req);

    if (!isAllowed) {
      return callback(new Error('CORS policy: Not allowed by CORS whitelist'));
    }

    return callback(null, {
      origin: origin || true,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    });
  })
);

// Request body parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString(), env: env.NODE_ENV });
});

// Rate limiting on sensitive authentication routes
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 60,
  message: 'Too many authentication attempts. Please try again in 15 minutes.',
});

// API Routes
app.use('/api/auth', authLimiter, require('./routes/auth.routes'));
app.use('/api/admin', require('./routes/admin.routes'));
app.use('/api/franchises', require('./routes/franchise.routes'));
app.use('/api/products', require('./routes/product.routes'));
app.use('/api/inventory', require('./routes/inventory.routes'));
app.use('/api/sales', require('./routes/sale.routes'));
app.use('/api/requests', require('./routes/request.routes'));
app.use('/api/transfers', require('./routes/transfer.routes'));
app.use('/api/reports', require('./routes/report.routes'));

// Serve static frontend build in production when available
const frontendDist = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.originalUrl.startsWith('/api') && req.originalUrl !== '/health') {
      return res.sendFile(path.join(frontendDist, 'index.html'));
    }
    next();
  });
}

// 404 Route Catch-all (for unhandled API routes)
app.use((req, res) => {
  res.status(404).json({ message: `Cannot ${req.method} ${req.originalUrl}` });
});

// Centralized error handling
app.use(errorHandler);

const server = app.listen(env.PORT, () => {
  logger.info(`JayKisan Enterprise API running on port ${env.PORT} [${env.NODE_ENV}]`);
});

// Graceful shutdown handling
function gracefulShutdown(signal) {
  logger.info(`Received ${signal}. Gracefully shutting down HTTP server...`);
  server.close(() => {
    logger.info('HTTP server closed. Exiting process.');
    process.exit(0);
  });
  // Force exit after 10 seconds if connections refuse to close
  setTimeout(() => {
    logger.error('Could not close connections in time, forcefully shutting down.');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

module.exports = app;

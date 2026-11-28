const logger = require('../utils/logger');
const env = require('../config/env');

function errorHandler(err, req, res, next) {
  const status = err.status || err.statusCode || 500;
  const isProd = env.isProduction;

  // Log error with context
  logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, {
    status,
    ip: req.ip,
    user: req.user?.id || 'anonymous',
    stack: isProd ? undefined : err.stack,
  });

  // Client-safe response
  let clientMessage = err.message || 'Internal server error';

  // In production, avoid leaking raw database or system error details
  if (status === 500 && isProd) {
    clientMessage = 'An unexpected server error occurred. Please try again later.';
  }

  res.status(status).json({
    message: clientMessage,
    ...(err.details && { details: err.details }),
    ...(!isProd && { stack: err.stack }),
  });
}

module.exports = errorHandler;

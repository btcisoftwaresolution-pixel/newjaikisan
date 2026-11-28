const env = require('../config/env');

const requests = new Map();

// Periodic cleanup of stale IP records every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [ip, data] of requests.entries()) {
    if (now > data.resetTime) {
      requests.delete(ip);
    }
  }
}, 5 * 60 * 1000).unref();

function createRateLimiter({
  windowMs = env.RATE_LIMIT.windowMs,
  maxAttempts = env.RATE_LIMIT.maxAttempts,
  message = 'Too many requests from this IP, please try again later.',
} = {}) {
  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    const now = Date.now();
    const record = requests.get(ip);

    if (!record || now > record.resetTime) {
      requests.set(ip, { count: 1, resetTime: now + windowMs });
      return next();
    }

    record.count += 1;
    if (record.count > maxAttempts) {
      const retryAfterSeconds = Math.ceil((record.resetTime - now) / 1000);
      res.setHeader('Retry-After', retryAfterSeconds);
      return res.status(429).json({ message, retryAfter: retryAfterSeconds });
    }

    return next();
  };
}

module.exports = { createRateLimiter };

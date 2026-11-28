const SENSITIVE_KEYS = new Set(['password', 'token', 'secret', 'authorization', 'credit_card']);

function sanitize(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 4) return obj;
  if (Array.isArray(obj)) return obj.map((item) => sanitize(item, depth + 1));

  const clean = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(k.toLowerCase())) {
      clean[k] = '[REDACTED]';
    } else if (typeof v === 'object' && v !== null) {
      clean[k] = sanitize(v, depth + 1);
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

function formatLog(level, message, meta = null) {
  const timestamp = new Date().toISOString();
  const metaStr = meta ? ` | ${JSON.stringify(sanitize(meta))}` : '';
  return `[${timestamp}] [${level.toUpperCase()}] ${message}${metaStr}`;
}

const logger = {
  info(message, meta = null) {
    console.log(formatLog('info', message, meta));
  },
  warn(message, meta = null) {
    console.warn(formatLog('warn', message, meta));
  },
  error(message, errorOrMeta = null) {
    if (errorOrMeta instanceof Error) {
      console.error(formatLog('error', message, { message: errorOrMeta.message, stack: errorOrMeta.stack }));
    } else {
      console.error(formatLog('error', message, errorOrMeta));
    }
  },
  debug(message, meta = null) {
    if (process.env.NODE_ENV !== 'production') {
      console.debug(formatLog('debug', message, meta));
    }
  },
};

module.exports = logger;

const jwt = require('jsonwebtoken');
const db = require('../config/db');
const env = require('../config/env');

async function auth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  let token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  // Allow token from query parameter for PDF downloads and direct report exports
  if (!token && req.query.token) {
    token = req.query.token;
  }

  if (!token) {
    return res.status(401).json({ message: 'Token required' });
  }

  try {
    const payload = jwt.verify(token, env.JWT.secret);

    // Check token revocation list if jti is present
    if (payload.jti) {
      const [revoked] = await db.query(
        'SELECT jti FROM revoked_tokens WHERE jti = ? AND expires_at > NOW()',
        [payload.jti]
      );
      if (revoked.length > 0) {
        return res.status(401).json({ message: 'Invalid or expired token' });
      }
    }

    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

function isAdminRole(roleName) {
  return ['Super Admin', 'Company Admin'].includes(roleName);
}

function isFranchiseRole(roleName) {
  return ['Franchise Owner', 'Franchise Operator'].includes(roleName);
}

function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role_name)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    next();
  };
}

module.exports = {
  auth,
  allowRoles,
  isAdminRole,
  isFranchiseRole,
};

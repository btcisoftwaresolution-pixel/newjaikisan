const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { randomUUID } = require('crypto');
const db = require('../config/db');
const env = require('../config/env');

exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const [rows] = await db.query(
    `SELECT u.*, r.role_name
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.email = ? AND u.status = 'Active'`,
    [email.toLowerCase().trim()]
  );
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  const token = jwt.sign(
    {
      id: user.id,
      role_name: user.role_name,
      franchise_id: user.franchise_id,
      name: user.name,
      jti: randomUUID(),
    },
    env.JWT.secret,
    { expiresIn: env.JWT.expiresIn }
  );

  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role_name,
      role_name: user.role_name,
      franchise_id: user.franchise_id,
    },
  });
};

exports.logout = async (req, res) => {
  if (req.user?.jti && req.user?.exp) {
    await db.query(
      'INSERT INTO revoked_tokens(jti, expires_at) VALUES(?, ?) ON DUPLICATE KEY UPDATE expires_at = VALUES(expires_at)',
      [req.user.jti, new Date(req.user.exp * 1000)]
    );
  }
  res.json({ message: 'Logged out' });
};

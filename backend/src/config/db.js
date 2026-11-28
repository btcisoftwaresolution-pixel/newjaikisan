const path = require('path');
const fs = require('fs');
const mysql = require('mysql2/promise');
const env = require('./env');
const logger = require('../utils/logger');

const poolConfig = env.DB.url
  ? {
      uri: env.DB.url,
      waitForConnections: true,
      connectionLimit: env.DB.connectionLimit,
      ssl: env.DB.ssl || undefined,
    }
  : {
      host: env.DB.host,
      port: env.DB.port,
      user: env.DB.user,
      password: env.DB.password,
      database: env.DB.database,
      waitForConnections: true,
      connectionLimit: env.DB.connectionLimit,
      ssl: env.DB.ssl || undefined,
    };

const pool = mysql.createPool(poolConfig);

(async () => {
  try {
    // 1. Core tables needed if running partial schema
    await pool.query(`
      CREATE TABLE IF NOT EXISTS company_inventory (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_model_id INT NOT NULL,
        quantity INT DEFAULT 0,
        UNIQUE KEY uq_company_inv(product_model_id)
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS inventory_movement_history (
        id INT AUTO_INCREMENT PRIMARY KEY,
        movement_type VARCHAR(50) NOT NULL,
        reference_type VARCHAR(50) NOT NULL,
        reference_id INT NULL,
        franchise_id INT NOT NULL,
        product_model_id INT NOT NULL,
        quantity_change INT NOT NULL,
        balance_after INT NOT NULL,
        notes TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS revoked_tokens (
        jti CHAR(36) PRIMARY KEY,
        expires_at DATETIME NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_revoked_tokens_expiry (expires_at)
      )
    `);

    // 2. Auto-seed if database is completely fresh (no users table found)
    const [tables] = await pool.query("SHOW TABLES LIKE 'users'");
    if (tables.length === 0) {
      logger.info('Fresh database detected. Initializing schema and seed data...');
      const schemaPath = path.resolve(__dirname, '../../sql/schema.sql');
      const seedPath = path.resolve(__dirname, '../../sql/seed.sql');

      if (fs.existsSync(schemaPath)) {
        const schema = fs.readFileSync(schemaPath, 'utf8');
        const statements = schema
          .split(';')
          .map((s) => s.trim())
          .filter(
            (s) =>
              s.length > 0 &&
              !s.toUpperCase().startsWith('CREATE DATABASE') &&
              !s.toUpperCase().startsWith('USE ')
          );
        for (const sql of statements) {
          try {
            await pool.query(sql);
          } catch (e) {
            // Ignore if table/constraint already exists
          }
        }
      }

      if (fs.existsSync(seedPath)) {
        const seed = fs.readFileSync(seedPath, 'utf8');
        const statements = seed
          .split(';')
          .map((s) => s.trim())
          .filter((s) => s.length > 0 && !s.toUpperCase().startsWith('USE '));
        for (const sql of statements) {
          try {
            await pool.query(sql);
          } catch (e) {
            // Ignore duplicates
          }
        }
      }
      logger.info('Database schema and seed data initialized successfully.');
    }
  } catch (error) {
    logger.warn('Database initialization notice: ' + error.message);
  }
})();

module.exports = pool;

CREATE DATABASE IF NOT EXISTS jaykisan;
USE jaykisan;

CREATE TABLE roles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  role_name VARCHAR(50) UNIQUE NOT NULL
);

CREATE TABLE franchises (
  id INT AUTO_INCREMENT PRIMARY KEY,
  franchise_name VARCHAR(120) NOT NULL,
  city VARCHAR(80) NOT NULL,
  address TEXT,
  mobile VARCHAR(20) NOT NULL,
  status ENUM('Active','Inactive') DEFAULT 'Active',
  INDEX idx_franchises_status (status)
);

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  mobile VARCHAR(20),
  email VARCHAR(120) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role_id INT NOT NULL,
  franchise_id INT NULL,
  status ENUM('Active','Inactive') DEFAULT 'Active',
  FOREIGN KEY (role_id) REFERENCES roles(id),
  FOREIGN KEY (franchise_id) REFERENCES franchises(id),
  INDEX idx_users_email (email),
  INDEX idx_users_franchise (franchise_id)
);

CREATE TABLE products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_name VARCHAR(120) NOT NULL,
  category VARCHAR(80) NOT NULL,
  INDEX idx_products_category (category)
);

CREATE TABLE product_models (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  model_name VARCHAR(120) NOT NULL,
  size VARCHAR(80),
  mrp DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  selling_price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  INDEX idx_product_models_product (product_id)
);

CREATE TABLE inventory (
  id INT AUTO_INCREMENT PRIMARY KEY,
  franchise_id INT NOT NULL,
  product_model_id INT NOT NULL,
  quantity INT DEFAULT 0,
  UNIQUE KEY uq_inv (franchise_id, product_model_id),
  FOREIGN KEY (franchise_id) REFERENCES franchises(id),
  FOREIGN KEY (product_model_id) REFERENCES product_models(id),
  INDEX idx_inventory_franchise (franchise_id)
);

CREATE TABLE company_inventory (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_model_id INT NOT NULL,
  quantity INT DEFAULT 0,
  UNIQUE KEY uq_company_inv (product_model_id),
  FOREIGN KEY (product_model_id) REFERENCES product_models(id)
);

CREATE TABLE sales (
  id INT AUTO_INCREMENT PRIMARY KEY,
  invoice_no VARCHAR(60) UNIQUE NOT NULL,
  franchise_id INT NOT NULL,
  customer_name VARCHAR(120) NOT NULL,
  payment_type ENUM('Cash','Online') NOT NULL DEFAULT 'Cash',
  total_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (franchise_id) REFERENCES franchises(id),
  INDEX idx_sales_franchise_created (franchise_id, created_at),
  INDEX idx_sales_created (created_at)
);

CREATE TABLE sale_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sale_id INT NOT NULL,
  product_model_id INT NOT NULL,
  qty INT NOT NULL DEFAULT 1,
  rate DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
  FOREIGN KEY (product_model_id) REFERENCES product_models(id),
  INDEX idx_sale_items_sale (sale_id)
);

CREATE TABLE product_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  franchise_id INT NOT NULL,
  product_model_id INT NOT NULL,
  qty INT NOT NULL DEFAULT 1,
  status ENUM('Pending','Approved','Rejected','Fulfilled') DEFAULT 'Pending',
  remarks TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (franchise_id) REFERENCES franchises(id),
  FOREIGN KEY (product_model_id) REFERENCES product_models(id),
  INDEX idx_requests_franchise_status (franchise_id, status),
  INDEX idx_requests_status (status),
  INDEX idx_requests_created (created_at)
);

CREATE TABLE stock_transfers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  transfer_no VARCHAR(60) UNIQUE NOT NULL,
  source_franchise_id INT NOT NULL,
  destination_franchise_id INT NOT NULL,
  status ENUM('Created','InTransit','Received','Cancelled') DEFAULT 'Created',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (source_franchise_id) REFERENCES franchises(id),
  FOREIGN KEY (destination_franchise_id) REFERENCES franchises(id),
  INDEX idx_transfers_source (source_franchise_id, status),
  INDEX idx_transfers_destination (destination_franchise_id, status),
  INDEX idx_transfers_created (created_at)
);

CREATE TABLE stock_transfer_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  transfer_id INT NOT NULL,
  product_model_id INT NOT NULL,
  qty INT NOT NULL DEFAULT 1,
  FOREIGN KEY (transfer_id) REFERENCES stock_transfers(id) ON DELETE CASCADE,
  FOREIGN KEY (product_model_id) REFERENCES product_models(id),
  INDEX idx_transfer_items_transfer (transfer_id)
);

CREATE TABLE inventory_movement_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  movement_type VARCHAR(50) NOT NULL,
  reference_type VARCHAR(50) NOT NULL,
  reference_id INT NULL,
  franchise_id INT NOT NULL,
  product_model_id INT NOT NULL,
  quantity_change INT NOT NULL,
  balance_after INT NOT NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (franchise_id) REFERENCES franchises(id),
  FOREIGN KEY (product_model_id) REFERENCES product_models(id),
  INDEX idx_inv_movement_franchise_date (franchise_id, created_at),
  INDEX idx_inv_movement_product (product_model_id)
);

CREATE TABLE revoked_tokens (
  jti CHAR(36) PRIMARY KEY,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_revoked_tokens_expiry (expires_at)
);

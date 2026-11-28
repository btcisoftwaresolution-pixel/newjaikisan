const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { isAdminRole } = require('../middleware/auth');
const logger = require('../utils/logger');

function isValidPhone(phone) {
  return /^\+?[0-9\s-]{7,15}$/.test(phone || '');
}

exports.listFranchises = async (req, res) => {
  if (req.user.franchise_id) {
    const [rows] = await db.query('SELECT * FROM franchises WHERE id = ? ORDER BY id DESC', [req.user.franchise_id]);
    return res.json(rows);
  }
  const [rows] = await db.query('SELECT * FROM franchises ORDER BY id DESC');
  res.json(rows);
};

exports.dashboardSummary = async (req, res) => {
  // 1. Fetch system-wide KPI totals in parallel
  const [[inventoryKpi], [salesKpi], [requestsKpi]] = await Promise.all([
    db.query('SELECT COALESCE(SUM(quantity), 0) AS total_inventory FROM inventory'),
    db.query(
      `SELECT COUNT(*) AS current_month_sales 
       FROM sales 
       WHERE MONTH(created_at) = MONTH(CURDATE()) AND YEAR(created_at) = YEAR(CURDATE())`
    ),
    db.query("SELECT COUNT(*) AS pending_requests FROM product_requests WHERE status = 'Pending'"),
  ]);

  // 2. High-performance aggregated query replacing former N+1 loop (0 extra queries per franchise)
  const [franchises] = await db.query(`
    SELECT 
      f.id,
      f.franchise_name,
      f.status,
      COALESCE(inv.total_stock, 0) AS available_stock,
      COALESCE(sales.sale_count, 0) AS current_month_sale_count,
      COALESCE(reqs.request_count, 0) AS requests
    FROM franchises f
    LEFT JOIN (
      SELECT franchise_id, SUM(quantity) AS total_stock
      FROM inventory
      GROUP BY franchise_id
    ) inv ON inv.franchise_id = f.id
    LEFT JOIN (
      SELECT franchise_id, COUNT(*) AS sale_count
      FROM sales
      WHERE MONTH(created_at) = MONTH(CURDATE()) AND YEAR(created_at) = YEAR(CURDATE())
      GROUP BY franchise_id
    ) sales ON sales.franchise_id = f.id
    LEFT JOIN (
      SELECT franchise_id, COUNT(*) AS request_count
      FROM product_requests
      GROUP BY franchise_id
    ) reqs ON reqs.franchise_id = f.id
    ORDER BY f.franchise_name
  `);

  res.json({
    kpis: {
      total_franchises: franchises.length,
      total_inventory: Number(inventoryKpi[0]?.total_inventory || 0),
      current_month_sales: Number(salesKpi[0]?.current_month_sales || 0),
      pending_requests: Number(requestsKpi[0]?.pending_requests || 0),
    },
    franchises: franchises.map((f) => ({
      ...f,
      available_stock: Number(f.available_stock),
      current_month_sale_count: Number(f.current_month_sale_count),
      requests: Number(f.requests),
    })),
  });
};

exports.getFranchiseDetails = async (req, res) => {
  const id = req.params.id;
  if (req.user.franchise_id && Number(req.user.franchise_id) !== Number(id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const [[franchise]] = await db.query('SELECT * FROM franchises WHERE id = ?', [id]);
  if (!franchise) return res.status(404).json({ message: 'Franchise not found' });

  const [products] = await db.query(
    `SELECT pm.id, pm.model_name, pm.size, p.product_name, pm.selling_price, pm.mrp
     FROM inventory i
     JOIN product_models pm ON pm.id = i.product_model_id
     JOIN products p ON p.id = pm.product_id
     WHERE i.franchise_id = ?`,
    [id]
  );

  const [inventory] = await db.query(
    `SELECT i.quantity, p.product_name, pm.model_name, pm.size, pm.selling_price
     FROM inventory i
     JOIN product_models pm ON pm.id = i.product_model_id
     JOIN products p ON p.id = pm.product_id
     WHERE i.franchise_id = ? ORDER BY p.product_name`,
    [id]
  );

  const [sales] = await db.query(
    `SELECT s.id, s.invoice_no, s.payment_type, s.total_amount, s.created_at
     FROM sales s WHERE s.franchise_id = ? ORDER BY s.created_at DESC LIMIT 5`,
    [id]
  );

  const [requests] = await db.query(
    `SELECT pr.id, pr.status, pr.qty, pr.created_at, p.product_name, pm.model_name, pm.size
     FROM product_requests pr
     JOIN product_models pm ON pm.id = pr.product_model_id
     JOIN products p ON p.id = pm.product_id
     WHERE pr.franchise_id = ? ORDER BY pr.created_at DESC`,
    [id]
  );

  const [movement] = await db.query(
    `SELECT ih.movement_type, ih.quantity_change, ih.balance_after, ih.notes, ih.created_at, p.product_name, pm.model_name, pm.size
     FROM inventory_movement_history ih
     JOIN product_models pm ON pm.id = ih.product_model_id
     JOIN products p ON p.id = pm.product_id
     WHERE ih.franchise_id = ? ORDER BY ih.created_at DESC LIMIT 10`,
    [id]
  );

  res.json({ franchise, products, inventory, sales, requests, movement });
};

exports.getFranchiseStock = async (req, res) => {
  const id = req.params.id;
  if (req.user.franchise_id && Number(req.user.franchise_id) !== Number(id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  const [rows] = await db.query(
    `SELECT i.quantity, p.product_name, pm.model_name, pm.size, pm.selling_price, pm.mrp
     FROM inventory i
     JOIN product_models pm ON pm.id = i.product_model_id
     JOIN products p ON p.id = pm.product_id
     WHERE i.franchise_id = ? ORDER BY p.product_name`,
    [id]
  );
  res.json(rows);
};

exports.createFranchise = async (req, res) => {
  const {
    franchise_name,
    owner_name,
    email,
    mobile,
    address,
    city,
    status = 'Active',
    password = 'Franchise@123',
  } = req.body;

  if (!req.user || !isAdminRole(req.user.role_name)) {
    return res.status(403).json({ message: 'Only admins can create franchises' });
  }

  if (!franchise_name || !city || !mobile || !owner_name || !email) {
    return res.status(400).json({ message: 'franchise_name, owner_name, email, city and mobile are required' });
  }

  if (!isValidPhone(mobile)) {
    return res.status(400).json({ message: 'Please enter a valid phone number' });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: 'Please enter a valid email address' });
  }

  const normalizedEmail = email.toLowerCase().trim();
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const [[existingUser]] = await connection.query('SELECT id FROM users WHERE email = ? LIMIT 1', [
      normalizedEmail,
    ]);
    if (existingUser) {
      await connection.rollback();
      return res.status(409).json({ message: 'A user with this email already exists' });
    }

    const [[existingFranchise]] = await connection.query(
      'SELECT id FROM franchises WHERE franchise_name = ? LIMIT 1',
      [franchise_name.trim()]
    );
    if (existingFranchise) {
      await connection.rollback();
      return res.status(409).json({ message: 'A franchise with this name already exists' });
    }

    const [franchiseResult] = await connection.query(
      'INSERT INTO franchises(franchise_name,city,address,mobile,status) VALUES(?,?,?,?,?)',
      [franchise_name.trim(), city.trim(), address || '', mobile.trim(), status]
    );

    const franchiseId = franchiseResult.insertId;
    const hashedPassword = await bcrypt.hash(password, 10);
    const roleId = 3; // Franchise Owner role

    await connection.query(
      'INSERT INTO users(name,mobile,email,password,role_id,franchise_id,status) VALUES(?,?,?,?,?,?,?)',
      [owner_name.trim(), mobile.trim(), normalizedEmail, hashedPassword, roleId, franchiseId, 'Active']
    );

    await connection.commit();
    res.status(201).json({ id: franchiseId, message: 'Franchise created successfully' });
  } catch (error) {
    await connection.rollback();
    logger.error('Failed to create franchise', error);
    res.status(500).json({ message: 'Failed to create franchise' });
  } finally {
    connection.release();
  }
};

exports.updateFranchise = async (req, res) => {
  if (!req.user || !isAdminRole(req.user.role_name)) {
    return res.status(403).json({ message: 'Only admins can update franchises' });
  }

  const { franchise_name, city, address, mobile, status = 'Active' } = req.body;
  if (!franchise_name || !city || !mobile) {
    return res.status(400).json({ message: 'franchise_name, city and mobile are required' });
  }
  const [result] = await db.query(
    'UPDATE franchises SET franchise_name=?,city=?,address=?,mobile=?,status=? WHERE id=?',
    [franchise_name, city, address || '', mobile, status, req.params.id]
  );
  if (!result.affectedRows) return res.status(404).json({ message: 'Franchise not found' });
  res.json({ message: 'Franchise updated' });
};

exports.deleteFranchise = async (req, res) => {
  if (!req.user || !isAdminRole(req.user.role_name)) {
    return res.status(403).json({ message: 'Only admins can deactivate franchises' });
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [[franchise]] = await connection.query('SELECT id, status FROM franchises WHERE id=? FOR UPDATE', [
      req.params.id,
    ]);
    if (!franchise) {
      await connection.rollback();
      return res.status(404).json({ message: 'Franchise not found' });
    }
    if (franchise.status === 'Inactive') {
      await connection.rollback();
      return res.status(400).json({ message: 'Franchise already inactive' });
    }
    await connection.query('UPDATE franchises SET status=? WHERE id=?', ['Inactive', req.params.id]);
    await connection.query('UPDATE users SET status=? WHERE franchise_id=?', ['Inactive', req.params.id]);
    await connection.commit();
    res.json({ message: 'Franchise deactivated' });
  } catch (error) {
    await connection.rollback();
    logger.error('Failed to deactivate franchise', error);
    res.status(500).json({ message: 'Failed to deactivate franchise' });
  } finally {
    connection.release();
  }
};

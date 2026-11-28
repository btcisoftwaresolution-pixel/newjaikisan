const PDFDocument = require('pdfkit');
const db = require('../config/db');
const { logInventoryMovement } = require('../services/inventory.service');
const { renderCommercialInvoice } = require('../services/invoice.service');

exports.listSales = async (req, res) => {
  let sql = `SELECT s.*, f.franchise_name
             FROM sales s
             JOIN franchises f ON f.id = s.franchise_id`;
  const args = [];
  if (req.user.franchise_id) {
    sql += ' WHERE s.franchise_id = ?';
    args.push(req.user.franchise_id);
  }
  sql += ' ORDER BY s.id DESC';
  const [rows] = await db.query(sql, args);
  res.json(rows);
};

exports.getFranchiseSales = async (req, res) => {
  const id = req.params.id;
  if (req.user.franchise_id && Number(req.user.franchise_id) !== Number(id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  const start = req.query.from || '';
  const end = req.query.to || '';
  let sql = `SELECT s.id, s.invoice_no, s.customer_name, s.payment_type, s.total_amount, s.created_at, p.product_name, pm.model_name, pm.size
             FROM sales s
             JOIN sale_items si ON si.sale_id = s.id
             JOIN product_models pm ON pm.id = si.product_model_id
             JOIN products p ON p.id = pm.product_id
             WHERE s.franchise_id = ?`;
  const args = [id];
  if (start) {
    sql += ' AND DATE(s.created_at) >= ?';
    args.push(start);
  }
  if (end) {
    sql += ' AND DATE(s.created_at) <= ?';
    args.push(end);
  }
  sql += ' ORDER BY s.created_at DESC';
  const [rows] = await db.query(sql, args);
  res.json(rows);
};

exports.getSaleById = async (req, res) => {
  const [saleRows] = await db.query(
    `SELECT s.*, f.franchise_name, f.city, f.mobile, f.address
     FROM sales s
     JOIN franchises f ON f.id = s.franchise_id
     WHERE s.id = ?`,
    [req.params.id]
  );
  const sale = saleRows[0];
  if (!sale) return res.status(404).json({ message: 'Sale not found' });
  if (req.user.franchise_id && Number(req.user.franchise_id) !== Number(sale.franchise_id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  const [itemRows] = await db.query(
    `SELECT si.*, p.product_name, pm.model_name, pm.size
     FROM sale_items si
     JOIN product_models pm ON pm.id = si.product_model_id
     JOIN products p ON p.id = pm.product_id
     WHERE si.sale_id = ?`,
    [req.params.id]
  );
  res.json({ sale, items: itemRows });
};

exports.createSale = async (req, res) => {
  const resolvedFranchiseId = req.user?.franchise_id ?? req.body?.franchise_id ?? null;
  const { customer_name, payment_type, items = [] } = req.body;

  if (!resolvedFranchiseId) {
    if (req.user?.role_name && ['Franchise Owner', 'Franchise Operator'].includes(req.user.role_name)) {
      return res.status(400).json({ message: 'Your account is not linked to any franchise' });
    }
    return res.status(400).json({ message: 'franchise_id, customer_name, payment_type and at least one item are required' });
  }
  if (!customer_name || !['Cash', 'Online'].includes(payment_type) || !items.length) {
    return res.status(400).json({ message: 'customer_name, payment_type and at least one item are required' });
  }
  if (req.user?.franchise_id && req.body?.franchise_id && Number(req.body.franchise_id) !== Number(req.user.franchise_id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  const franchise_id = Number(resolvedFranchiseId);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    let total = 0;

    // Validate inventory availability for all items first
    for (const item of items) {
      const qty = Number(item.qty);
      const rate = Number(item.rate);
      if (!item.product_model_id || qty <= 0 || rate < 0) {
        const err = new Error('Invalid sale item');
        err.status = 400;
        throw err;
      }
      const [inventory] = await conn.query(
        'SELECT quantity FROM inventory WHERE franchise_id=? AND product_model_id=? FOR UPDATE',
        [franchise_id, item.product_model_id]
      );
      if (!inventory[0] || inventory[0].quantity < qty) {
        const err = new Error('Insufficient stock. Create product request.');
        err.status = 400;
        throw err;
      }
      total += rate * qty;
    }

    const invoice_no = `INV-${Date.now()}`;
    const [sale] = await conn.query(
      'INSERT INTO sales(invoice_no,franchise_id,customer_name,payment_type,total_amount) VALUES(?,?,?,?,?)',
      [invoice_no, franchise_id, customer_name, payment_type, total]
    );

    // Persist sale items and debit inventory
    for (const item of items) {
      const qty = Number(item.qty);
      const rate = Number(item.rate);
      await conn.query(
        'INSERT INTO sale_items(sale_id,product_model_id,qty,rate,amount) VALUES(?,?,?,?,?)',
        [sale.insertId, item.product_model_id, qty, rate, qty * rate]
      );
      await conn.query(
        'UPDATE inventory SET quantity = quantity - ? WHERE franchise_id = ? AND product_model_id = ?',
        [qty, franchise_id, item.product_model_id]
      );
      const [inventoryRows] = await conn.query(
        'SELECT quantity FROM inventory WHERE franchise_id=? AND product_model_id=?',
        [franchise_id, item.product_model_id]
      );
      await logInventoryMovement(conn, {
        movementType: 'Sale',
        referenceType: 'sale',
        referenceId: sale.insertId,
        franchiseId: franchise_id,
        productModelId: item.product_model_id,
        quantityChange: -qty,
        balanceAfter: inventoryRows[0]?.quantity ?? 0,
        notes: 'Product sale',
      });
    }

    await conn.commit();
    res.status(201).json({ id: sale.insertId, invoice_no, total_amount: total });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

exports.updateSale = async (req, res) => {
  const { customer_name, payment_type } = req.body;
  if (!customer_name || !['Cash', 'Online'].includes(payment_type)) {
    return res.status(400).json({ message: 'customer_name and payment_type are required' });
  }
  const [[sale]] = await db.query('SELECT * FROM sales WHERE id = ?', [req.params.id]);
  if (!sale) return res.status(404).json({ message: 'Sale not found' });
  if (req.user.franchise_id && Number(req.user.franchise_id) !== Number(sale.franchise_id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  await db.query('UPDATE sales SET customer_name = ?, payment_type = ? WHERE id = ?', [
    customer_name,
    payment_type,
    req.params.id,
  ]);
  res.json({ message: 'Sale updated' });
};

exports.deleteSale = async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [[sale]] = await conn.query('SELECT * FROM sales WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!sale) {
      await conn.rollback();
      return res.status(404).json({ message: 'Sale not found' });
    }
    if (req.user.franchise_id && Number(req.user.franchise_id) !== Number(sale.franchise_id)) {
      await conn.rollback();
      return res.status(403).json({ message: 'Forbidden' });
    }
    const [items] = await conn.query('SELECT * FROM sale_items WHERE sale_id = ?', [req.params.id]);
    for (const item of items) {
      await conn.query(
        'UPDATE inventory SET quantity = quantity + ? WHERE franchise_id = ? AND product_model_id = ?',
        [item.qty, sale.franchise_id, item.product_model_id]
      );
      const [inventoryRows] = await conn.query(
        'SELECT quantity FROM inventory WHERE franchise_id=? AND product_model_id=?',
        [sale.franchise_id, item.product_model_id]
      );
      await logInventoryMovement(conn, {
        movementType: 'Sale Reversal',
        referenceType: 'sale',
        referenceId: sale.id,
        franchiseId: sale.franchise_id,
        productModelId: item.product_model_id,
        quantityChange: item.qty,
        balanceAfter: inventoryRows[0]?.quantity ?? 0,
        notes: 'Sale deleted and stock restored',
      });
    }
    await conn.query('DELETE FROM sale_items WHERE sale_id = ?', [req.params.id]);
    await conn.query('DELETE FROM sales WHERE id = ?', [req.params.id]);
    await conn.commit();
    res.json({ message: 'Sale deleted' });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

exports.downloadInvoice = async (req, res) => {
  const [rows] = await db.query(
    `SELECT s.*, f.franchise_name, f.city, f.mobile, f.address
     FROM sales s
     JOIN franchises f ON f.id = s.franchise_id
     WHERE s.id = ?`,
    [req.params.id]
  );
  const sale = rows[0];
  if (!sale) return res.status(404).json({ message: 'Sale not found' });
  if (req.user.franchise_id && Number(req.user.franchise_id) !== Number(sale.franchise_id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const [items] = await db.query(
    `SELECT si.*, p.product_name, pm.model_name, pm.size
     FROM sale_items si
     JOIN product_models pm ON pm.id = si.product_model_id
     JOIN products p ON p.id = pm.product_id
     WHERE sale_id = ?`,
    [req.params.id]
  );

  const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${sale.invoice_no}.pdf"`);
  doc.pipe(res);
  renderCommercialInvoice(doc, sale, items);
  doc.end();
};

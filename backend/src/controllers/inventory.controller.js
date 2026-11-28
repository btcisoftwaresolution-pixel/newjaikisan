const db = require('../config/db');
const { logInventoryMovement } = require('../services/inventory.service');

exports.listInventory = async (req, res) => {
  let sql = `SELECT i.*, f.franchise_name, p.product_name, pm.model_name, pm.size
             FROM inventory i
             JOIN franchises f ON f.id = i.franchise_id
             JOIN product_models pm ON pm.id = i.product_model_id
             JOIN products p ON p.id = pm.product_id`;
  const args = [];
  if (req.user.franchise_id) {
    sql += ' WHERE i.franchise_id = ?';
    args.push(req.user.franchise_id);
  }
  sql += ' ORDER BY f.franchise_name, p.product_name, pm.model_name';
  const [rows] = await db.query(sql, args);
  res.json(rows);
};

exports.getInventoryItem = async (req, res) => {
  const [rows] = await db.query(
    `SELECT i.*, f.franchise_name, p.product_name, pm.model_name, pm.size
     FROM inventory i
     JOIN franchises f ON f.id = i.franchise_id
     JOIN product_models pm ON pm.id = i.product_model_id
     JOIN products p ON p.id = pm.product_id
     WHERE i.id = ?`,
    [req.params.id]
  );
  const row = rows[0];
  if (!row) return res.status(404).json({ message: 'Inventory entry not found' });
  if (req.user.franchise_id && Number(req.user.franchise_id) !== Number(row.franchise_id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  res.json(row);
};

exports.allocateInventory = async (req, res) => {
  const { franchise_id, product_model_id, quantity } = req.body;
  if (!franchise_id || !product_model_id || Number(quantity) <= 0) {
    return res.status(400).json({ message: 'franchise_id, product_model_id and positive quantity are required' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      `INSERT INTO inventory(franchise_id,product_model_id,quantity) VALUES(?,?,?)
       ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
      [franchise_id, product_model_id, Number(quantity)]
    );
    const [inventoryRows] = await conn.query(
      'SELECT quantity FROM inventory WHERE franchise_id=? AND product_model_id=?',
      [franchise_id, product_model_id]
    );
    await logInventoryMovement(conn, {
      movementType: 'Allocation',
      referenceType: 'allocation',
      referenceId: null,
      franchiseId: franchise_id,
      productModelId: product_model_id,
      quantityChange: Number(quantity),
      balanceAfter: inventoryRows[0]?.quantity ?? 0,
      notes: 'Admin allocation',
    });
    await conn.commit();
    res.json({ message: 'Inventory allocated' });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

exports.updateInventoryAllocation = async (req, res) => {
  const { quantity } = req.body;
  if (!quantity || Number(quantity) <= 0) {
    return res.status(400).json({ message: 'quantity is required' });
  }
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT * FROM inventory WHERE id = ? FOR UPDATE', [req.params.id]);
    const row = rows[0];
    if (!row) {
      await conn.rollback();
      return res.status(404).json({ message: 'Inventory allocation not found' });
    }
    const delta = Number(quantity) - Number(row.quantity);
    await conn.query('UPDATE inventory SET quantity = ? WHERE id = ?', [Number(quantity), req.params.id]);
    const [inventoryRows] = await conn.query('SELECT quantity FROM inventory WHERE id = ?', [req.params.id]);
    await logInventoryMovement(conn, {
      movementType: 'Allocation Update',
      referenceType: 'allocation',
      referenceId: row.id,
      franchiseId: row.franchise_id,
      productModelId: row.product_model_id,
      quantityChange: delta,
      balanceAfter: inventoryRows[0]?.quantity ?? 0,
      notes: 'Admin adjusted allocation',
    });
    await conn.commit();
    res.json({ message: 'Inventory allocation updated' });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

exports.deleteInventoryAllocation = async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT * FROM inventory WHERE id = ? FOR UPDATE', [req.params.id]);
    const row = rows[0];
    if (!row) {
      await conn.rollback();
      return res.status(404).json({ message: 'Inventory allocation not found' });
    }
    await conn.query('UPDATE inventory SET quantity = quantity - ? WHERE id = ?', [Number(row.quantity), req.params.id]);
    const [inventoryRows] = await conn.query('SELECT quantity FROM inventory WHERE id = ?', [req.params.id]);
    await logInventoryMovement(conn, {
      movementType: 'Allocation Reversal',
      referenceType: 'allocation',
      referenceId: row.id,
      franchiseId: row.franchise_id,
      productModelId: row.product_model_id,
      quantityChange: -Number(row.quantity),
      balanceAfter: inventoryRows[0]?.quantity ?? 0,
      notes: 'Admin removed allocation',
    });
    await conn.query('DELETE FROM inventory WHERE id = ?', [req.params.id]);
    await conn.commit();
    res.json({ message: 'Inventory allocation deleted' });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

exports.updateInventoryItem = async (req, res) => {
  const { quantity } = req.body;
  if (!quantity || Number(quantity) < 0) {
    return res.status(400).json({ message: 'A non-negative quantity is required' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [[row]] = await conn.query('SELECT * FROM inventory WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!row) {
      await conn.rollback();
      return res.status(404).json({ message: 'Inventory entry not found' });
    }
    const nextQuantity = Number(quantity);
    await conn.query('UPDATE inventory SET quantity = ? WHERE id = ?', [nextQuantity, req.params.id]);
    await logInventoryMovement(conn, {
      movementType: 'Inventory Adjustment',
      referenceType: 'inventory',
      referenceId: req.params.id,
      franchiseId: row.franchise_id,
      productModelId: row.product_model_id,
      quantityChange: nextQuantity - row.quantity,
      balanceAfter: nextQuantity,
      notes: 'Admin inventory adjustment',
    });
    await conn.commit();
    res.json({ message: 'Inventory updated' });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

exports.deleteInventoryItem = async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [[row]] = await conn.query('SELECT * FROM inventory WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!row) {
      await conn.rollback();
      return res.status(404).json({ message: 'Inventory entry not found' });
    }
    await conn.query('UPDATE inventory SET quantity = 0 WHERE id = ?', [req.params.id]);
    await logInventoryMovement(conn, {
      movementType: 'Inventory Removal',
      referenceType: 'inventory',
      referenceId: req.params.id,
      franchiseId: row.franchise_id,
      productModelId: row.product_model_id,
      quantityChange: -row.quantity,
      balanceAfter: 0,
      notes: 'Admin inventory removal',
    });
    await conn.commit();
    res.json({ message: 'Inventory entry removed' });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

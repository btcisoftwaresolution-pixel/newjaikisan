const db = require('../config/db');
const { logInventoryMovement } = require('../services/inventory.service');

exports.listTransfers = async (req, res) => {
  let sql = `SELECT st.*, sf.franchise_name AS source_franchise_name, df.franchise_name AS destination_franchise_name
             FROM stock_transfers st
             JOIN franchises sf ON sf.id = st.source_franchise_id
             JOIN franchises df ON df.id = st.destination_franchise_id`;
  const args = [];
  if (req.user.franchise_id) {
    sql += ' WHERE st.source_franchise_id = ? OR st.destination_franchise_id = ?';
    args.push(req.user.franchise_id, req.user.franchise_id);
  }
  sql += ' ORDER BY st.id DESC';
  const [rows] = await db.query(sql, args);
  res.json(rows);
};

exports.getTransferById = async (req, res) => {
  const [rows] = await db.query(
    `SELECT st.*, sf.franchise_name AS source_franchise_name, df.franchise_name AS destination_franchise_name
     FROM stock_transfers st
     JOIN franchises sf ON sf.id = st.source_franchise_id
     JOIN franchises df ON df.id = st.destination_franchise_id
     WHERE st.id = ?`,
    [req.params.id]
  );
  const transfer = rows[0];
  if (!transfer) return res.status(404).json({ message: 'Transfer not found' });
  if (
    req.user.franchise_id &&
    Number(req.user.franchise_id) !== Number(transfer.source_franchise_id) &&
    Number(req.user.franchise_id) !== Number(transfer.destination_franchise_id)
  ) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  const [items] = await db.query('SELECT * FROM stock_transfer_items WHERE transfer_id = ?', [req.params.id]);
  res.json({ transfer, items });
};

exports.createTransfer = async (req, res) => {
  const { source_franchise_id, destination_franchise_id, items = [] } = req.body;
  if (
    !source_franchise_id ||
    !destination_franchise_id ||
    String(source_franchise_id) === String(destination_franchise_id) ||
    !items.length
  ) {
    return res.status(400).json({ message: 'Valid source, destination and items are required' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const transfer_no = `TR-${Date.now()}`;
    const [transfer] = await conn.query(
      'INSERT INTO stock_transfers(transfer_no,source_franchise_id,destination_franchise_id,status) VALUES(?,?,?,?)',
      [transfer_no, source_franchise_id, destination_franchise_id, 'InTransit']
    );

    for (const item of items) {
      const qty = Number(item.qty);
      if (!item.product_model_id || qty <= 0) {
        const err = new Error('Invalid transfer item');
        err.status = 400;
        throw err;
      }
      const [inventory] = await conn.query(
        'SELECT quantity FROM inventory WHERE franchise_id=? AND product_model_id=? FOR UPDATE',
        [source_franchise_id, item.product_model_id]
      );
      if (!inventory[0] || inventory[0].quantity < qty) {
        const err = new Error('Insufficient source stock for transfer');
        err.status = 400;
        throw err;
      }
      await conn.query(
        'UPDATE inventory SET quantity = quantity - ? WHERE franchise_id = ? AND product_model_id = ?',
        [qty, source_franchise_id, item.product_model_id]
      );
      const [sourceInventory] = await conn.query(
        'SELECT quantity FROM inventory WHERE franchise_id=? AND product_model_id=?',
        [source_franchise_id, item.product_model_id]
      );
      await logInventoryMovement(conn, {
        movementType: 'Transfer Out',
        referenceType: 'stock_transfer',
        referenceId: transfer.insertId,
        franchiseId: source_franchise_id,
        productModelId: item.product_model_id,
        quantityChange: -qty,
        balanceAfter: sourceInventory[0]?.quantity ?? 0,
        notes: 'Inventory transfer created',
      });
      await conn.query(
        'INSERT INTO stock_transfer_items(transfer_id,product_model_id,qty) VALUES(?,?,?)',
        [transfer.insertId, item.product_model_id, qty]
      );
    }

    await conn.commit();
    res.status(201).json({ id: transfer.insertId, transfer_no });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

exports.updateTransfer = async (req, res) => {
  const { status } = req.body;
  if (!['Created', 'InTransit', 'Cancelled'].includes(status)) {
    return res.status(400).json({ message: 'Invalid transfer status' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [[transfer]] = await conn.query('SELECT * FROM stock_transfers WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!transfer) {
      await conn.rollback();
      return res.status(404).json({ message: 'Transfer not found' });
    }
    if (transfer.status === 'Received' || transfer.status === 'Cancelled') {
      await conn.rollback();
      return res.status(400).json({ message: 'Only pending transfers can be edited' });
    }
    if (status === 'Cancelled') {
      const [items] = await conn.query('SELECT * FROM stock_transfer_items WHERE transfer_id = ?', [req.params.id]);
      for (const item of items) {
        await conn.query(
          'UPDATE inventory SET quantity = quantity + ? WHERE franchise_id = ? AND product_model_id = ?',
          [item.qty, transfer.source_franchise_id, item.product_model_id]
        );
        const [sourceInventory] = await conn.query(
          'SELECT quantity FROM inventory WHERE franchise_id=? AND product_model_id=?',
          [transfer.source_franchise_id, item.product_model_id]
        );
        await logInventoryMovement(conn, {
          movementType: 'Transfer Cancelled',
          referenceType: 'stock_transfer',
          referenceId: transfer.id,
          franchiseId: transfer.source_franchise_id,
          productModelId: item.product_model_id,
          quantityChange: item.qty,
          balanceAfter: sourceInventory[0]?.quantity ?? 0,
          notes: 'Transfer cancelled and stock returned',
        });
      }
    }
    await conn.query('UPDATE stock_transfers SET status = ? WHERE id = ?', [status, req.params.id]);
    await conn.commit();
    res.json({ message: status === 'Cancelled' ? 'Transfer cancelled' : 'Transfer updated' });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

exports.deleteTransfer = async (req, res) => {
  return exports.updateTransfer({ body: { status: 'Cancelled' }, params: req.params, user: req.user }, res);
};

exports.receiveTransfer = async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [[transfer]] = await conn.query('SELECT * FROM stock_transfers WHERE id=? FOR UPDATE', [req.params.id]);
    if (!transfer) {
      const err = new Error('Transfer not found');
      err.status = 404;
      throw err;
    }
    if (transfer.status !== 'InTransit') {
      const err = new Error('Only in-transit transfers can be received');
      err.status = 400;
      throw err;
    }
    if (req.user.franchise_id && Number(req.user.franchise_id) !== Number(transfer.destination_franchise_id)) {
      const err = new Error('Only destination franchise can receive this transfer');
      err.status = 403;
      throw err;
    }

    const [items] = await conn.query('SELECT * FROM stock_transfer_items WHERE transfer_id=?', [req.params.id]);
    for (const item of items) {
      await conn.query(
        `INSERT INTO inventory(franchise_id,product_model_id,quantity) VALUES(?,?,?)
         ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
        [transfer.destination_franchise_id, item.product_model_id, item.qty]
      );
      const [destinationInventory] = await conn.query(
        'SELECT quantity FROM inventory WHERE franchise_id=? AND product_model_id=?',
        [transfer.destination_franchise_id, item.product_model_id]
      );
      await logInventoryMovement(conn, {
        movementType: 'Transfer In',
        referenceType: 'stock_transfer',
        referenceId: transfer.id,
        franchiseId: transfer.destination_franchise_id,
        productModelId: item.product_model_id,
        quantityChange: item.qty,
        balanceAfter: destinationInventory[0]?.quantity ?? 0,
        notes: 'Inventory transfer received',
      });
    }
    await conn.query('UPDATE stock_transfers SET status=? WHERE id=?', ['Received', req.params.id]);
    await conn.commit();
    res.json({ message: 'Transfer received' });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

exports.cancelTransfer = async (req, res) => {
  return exports.updateTransfer({ body: { status: 'Cancelled' }, params: req.params, user: req.user }, res);
};

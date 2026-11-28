const db = require('../config/db');
const { logInventoryMovement } = require('../services/inventory.service');

exports.listRequests = async (req, res) => {
  let sql = `SELECT pr.*, f.franchise_name, p.product_name, pm.model_name, pm.size
             FROM product_requests pr
             JOIN franchises f ON f.id = pr.franchise_id
             JOIN product_models pm ON pm.id = pr.product_model_id
             JOIN products p ON p.id = pm.product_id`;
  const args = [];
  if (req.user.franchise_id) {
    sql += ' WHERE pr.franchise_id = ?';
    args.push(req.user.franchise_id);
  }
  sql += ' ORDER BY pr.id DESC';
  const [rows] = await db.query(sql, args);
  res.json(rows);
};

exports.getRequestById = async (req, res) => {
  const [rows] = await db.query(
    `SELECT pr.*, f.franchise_name, p.product_name, pm.model_name, pm.size
     FROM product_requests pr
     JOIN franchises f ON f.id = pr.franchise_id
     JOIN product_models pm ON pm.id = pr.product_model_id
     JOIN products p ON p.id = pm.product_id
     WHERE pr.id = ?`,
    [req.params.id]
  );
  const request = rows[0];
  if (!request) return res.status(404).json({ message: 'Request not found' });
  if (req.user.franchise_id && Number(req.user.franchise_id) !== Number(request.franchise_id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  res.json(request);
};

exports.getFranchiseRequests = async (req, res) => {
  const id = req.params.id;
  if (req.user.franchise_id && Number(req.user.franchise_id) !== Number(id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  const [rows] = await db.query(
    `SELECT pr.id, pr.status, pr.qty, pr.remarks, pr.created_at, p.product_name, pm.model_name, pm.size
     FROM product_requests pr
     JOIN product_models pm ON pm.id = pr.product_model_id
     JOIN products p ON p.id = pm.product_id
     WHERE pr.franchise_id = ? ORDER BY pr.created_at DESC`,
    [id]
  );
  res.json(rows);
};

exports.createRequest = async (req, res) => {
  const franchise_id = req.user.franchise_id || req.body.franchise_id;
  const { product_model_id, qty, remarks = '' } = req.body;
  if (!franchise_id || !product_model_id || Number(qty) <= 0) {
    return res.status(400).json({ message: 'franchise_id, product_model_id and qty are required' });
  }
  if (req.user.franchise_id && req.body.franchise_id && Number(req.body.franchise_id) !== Number(req.user.franchise_id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  const [result] = await db.query(
    'INSERT INTO product_requests(franchise_id,product_model_id,qty,remarks) VALUES(?,?,?,?)',
    [franchise_id, product_model_id, Number(qty), remarks]
  );
  res.status(201).json({ id: result.insertId, status: 'Pending' });
};

exports.updateRequest = async (req, res) => {
  const { qty, remarks } = req.body;
  if (!qty || Number(qty) <= 0) {
    return res.status(400).json({ message: 'A positive quantity is required' });
  }

  const [[request]] = await db.query('SELECT * FROM product_requests WHERE id = ?', [req.params.id]);
  if (!request) return res.status(404).json({ message: 'Request not found' });
  if (req.user.franchise_id && Number(req.user.franchise_id) !== Number(request.franchise_id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  if (!['Pending'].includes(request.status)) {
    return res.status(400).json({ message: 'Only pending requests can be edited' });
  }

  await db.query('UPDATE product_requests SET qty = ?, remarks = ? WHERE id = ?', [
    Number(qty),
    remarks ?? '',
    req.params.id,
  ]);
  res.json({ message: 'Request updated' });
};

exports.deleteRequest = async (req, res) => {
  const [[request]] = await db.query('SELECT * FROM product_requests WHERE id = ?', [req.params.id]);
  if (!request) return res.status(404).json({ message: 'Request not found' });
  if (req.user.franchise_id && Number(req.user.franchise_id) !== Number(request.franchise_id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  if (!['Pending'].includes(request.status)) {
    return res.status(400).json({ message: 'Only pending requests can be deleted' });
  }

  await db.query('DELETE FROM product_requests WHERE id = ?', [req.params.id]);
  res.json({ message: 'Request deleted' });
};

exports.updateRequestStatus = async (req, res) => {
  const allowed = ['Approved', 'Rejected', 'Fulfilled'];
  if (!allowed.includes(req.body.status)) {
    return res.status(400).json({ message: 'Invalid request status' });
  }
  if (req.user.franchise_id) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [requestRows] = await conn.query('SELECT * FROM product_requests WHERE id=? FOR UPDATE', [req.params.id]);
    const request = requestRows[0];
    if (!request) {
      const err = new Error('Request not found');
      err.status = 404;
      throw err;
    }
    const transitions = {
      Pending: ['Approved', 'Rejected'],
      Approved: ['Fulfilled'],
      Rejected: [],
      Fulfilled: [],
    };
    if (!transitions[request.status]?.includes(req.body.status)) {
      const err = new Error(`Cannot change a ${request.status} request to ${req.body.status}`);
      err.status = 400;
      throw err;
    }

    await conn.query('UPDATE product_requests SET status=?, remarks=COALESCE(?, remarks) WHERE id=?', [
      req.body.status,
      req.body.remarks ?? null,
      req.params.id,
    ]);

    if (['Approved', 'Fulfilled'].includes(req.body.status) && !['Approved', 'Fulfilled'].includes(request.status)) {
      await conn.query(
        `INSERT INTO company_inventory(product_model_id, quantity)
         SELECT ?, COALESCE(SUM(quantity), 0)
         FROM inventory
         WHERE product_model_id = ?
         ON DUPLICATE KEY UPDATE quantity = company_inventory.quantity`,
        [request.product_model_id, request.product_model_id]
      );
      const [companyInventoryRows] = await conn.query(
        'SELECT quantity FROM company_inventory WHERE product_model_id=? FOR UPDATE',
        [request.product_model_id]
      );
      if (!companyInventoryRows[0] || companyInventoryRows[0].quantity < request.qty) {
        const err = new Error('Insufficient company stock to approve this request');
        err.status = 400;
        throw err;
      }
      await conn.query(
        'UPDATE company_inventory SET quantity = quantity - ? WHERE product_model_id = ?',
        [request.qty, request.product_model_id]
      );
      const [companyInventoryAfterRows] = await conn.query(
        'SELECT quantity FROM company_inventory WHERE product_model_id=?',
        [request.product_model_id]
      );
      await logInventoryMovement(conn, {
        movementType: 'Request Approval',
        referenceType: 'product_request',
        referenceId: request.id,
        franchiseId: request.franchise_id,
        productModelId: request.product_model_id,
        quantityChange: -request.qty,
        balanceAfter: companyInventoryAfterRows[0]?.quantity ?? 0,
        notes: 'Company stock debit for approved request',
      });

      await conn.query(
        `INSERT INTO inventory(franchise_id,product_model_id,quantity) VALUES(?,?,?)
         ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
        [request.franchise_id, request.product_model_id, request.qty]
      );
      const [inventoryRows] = await conn.query(
        'SELECT quantity FROM inventory WHERE franchise_id=? AND product_model_id=?',
        [request.franchise_id, request.product_model_id]
      );
      await logInventoryMovement(conn, {
        movementType: 'Request Approval',
        referenceType: 'product_request',
        referenceId: request.id,
        franchiseId: request.franchise_id,
        productModelId: request.product_model_id,
        quantityChange: request.qty,
        balanceAfter: inventoryRows[0]?.quantity ?? 0,
        notes: 'Franchise stock credit for approved request',
      });
    }

    await conn.commit();
    res.json({ message: 'Request updated' });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const ExcelJS = require('exceljs');
const db = require('../config/db');

function formatLabel(key) {
  return key
    .split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

async function exportExcel(res, rows, name) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(name);
  if (rows[0]) {
    worksheet.columns = Object.keys(rows[0]).map((key) => ({
      header: formatLabel(key),
      key,
      width: 22
    }));
  }
  rows.forEach((row) => {
    const formattedRow = { ...row };
    for (const key in formattedRow) {
      if (formattedRow[key] && (key.includes('created_at') || key.includes('date') || key.includes('at') || formattedRow[key] instanceof Date)) {
        const d = new Date(formattedRow[key]);
        if (!isNaN(d.getTime())) {
          const day = String(d.getDate()).padStart(2, '0');
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const year = d.getFullYear();
          let hours = d.getHours();
          const minutes = String(d.getMinutes()).padStart(2, '0');
          const ampm = hours >= 12 ? 'PM' : 'AM';
          hours = hours % 12 || 12;
          const hoursStr = String(hours).padStart(2, '0');
          formattedRow[key] = `${day}/${month}/${year}, ${hoursStr}:${minutes} ${ampm}`;
        }
      }
    }
    worksheet.addRow(formattedRow);
  });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename=${name}.xlsx`);
  await workbook.xlsx.write(res);
  res.end();
}

function buildDateFilter(where, args, dateCol, startDate, endDate) {
  if (startDate) {
    where.push(`${dateCol} >= ?`);
    args.push(`${startDate} 00:00:00`);
  }
  if (endDate) {
    where.push(`${dateCol} <= ?`);
    args.push(`${endDate} 23:59:59`);
  }
}

exports.salesReport = async (req, res) => {
  const { startDate, endDate } = req.query;
  const where = [];
  const args = [];
  if (req.user.franchise_id) {
    where.push('s.franchise_id = ?');
    args.push(req.user.franchise_id);
  }
  buildDateFilter(where, args, 's.created_at', startDate, endDate);
  let sql = `SELECT s.invoice_no, f.franchise_name, s.customer_name, s.payment_type, s.total_amount, s.created_at
             FROM sales s
             JOIN franchises f ON f.id = s.franchise_id`;
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY s.created_at DESC';
  const [rows] = await db.query(sql, args);
  return req.query.export === 'excel' ? exportExcel(res, rows, 'sales_report') : res.json(rows);
};

exports.inventoryReport = async (req, res) => {
  let sql = `SELECT f.franchise_name, p.product_name, pm.model_name, pm.size, i.quantity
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
  return req.query.export === 'excel' ? exportExcel(res, rows, 'inventory_report') : res.json(rows);
};

exports.transferReport = async (req, res) => {
  const { startDate, endDate } = req.query;
  const where = [];
  const args = [];
  if (req.user.franchise_id) {
    where.push('(st.source_franchise_id = ? OR st.destination_franchise_id = ?)');
    args.push(req.user.franchise_id, req.user.franchise_id);
  }
  buildDateFilter(where, args, 'st.created_at', startDate, endDate);
  let sql = `SELECT st.transfer_no, sf.franchise_name source_franchise, df.franchise_name destination_franchise, st.status, st.created_at
             FROM stock_transfers st
             JOIN franchises sf ON sf.id = st.source_franchise_id
             JOIN franchises df ON df.id = st.destination_franchise_id`;
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY st.created_at DESC';
  const [rows] = await db.query(sql, args);
  return req.query.export === 'excel' ? exportExcel(res, rows, 'transfer_report') : res.json(rows);
};

exports.requestReport = async (req, res) => {
  const { startDate, endDate } = req.query;
  const where = [];
  const args = [];
  if (req.user.franchise_id) {
    where.push('pr.franchise_id = ?');
    args.push(req.user.franchise_id);
  }
  buildDateFilter(where, args, 'pr.created_at', startDate, endDate);
  let sql = `SELECT pr.id, f.franchise_name, p.product_name, pm.model_name, pm.size, pr.qty, pr.status, pr.created_at
             FROM product_requests pr
             JOIN franchises f ON f.id = pr.franchise_id
             JOIN product_models pm ON pm.id = pr.product_model_id
             JOIN products p ON p.id = pm.product_id`;
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY pr.created_at DESC';
  const [rows] = await db.query(sql, args);
  return req.query.export === 'excel' ? exportExcel(res, rows, 'request_report') : res.json(rows);
};

exports.movementReport = async (req, res) => {
  const { startDate, endDate } = req.query;
  const where = [];
  const args = [];
  if (req.user.franchise_id) {
    where.push('ih.franchise_id = ?');
    args.push(req.user.franchise_id);
  }
  buildDateFilter(where, args, 'ih.created_at', startDate, endDate);
  let sql = `SELECT ih.created_at, f.franchise_name, p.product_name, pm.model_name, pm.size, ih.movement_type, ih.quantity_change, ih.balance_after, ih.notes
             FROM inventory_movement_history ih
             JOIN franchises f ON f.id = ih.franchise_id
             JOIN product_models pm ON pm.id = ih.product_model_id
             JOIN products p ON p.id = pm.product_id`;
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY ih.created_at DESC';
  const [rows] = await db.query(sql, args);
  return req.query.export === 'excel' ? exportExcel(res, rows, 'movement_report') : res.json(rows);
};

exports.stockReport = async (req, res) => {
  let sql = `SELECT f.franchise_name, p.product_name, pm.model_name, pm.size, i.quantity, pm.selling_price
             FROM inventory i
             JOIN franchises f ON f.id = i.franchise_id
             JOIN product_models pm ON pm.id = i.product_model_id
             JOIN products p ON p.id = pm.product_id`;
  const args = [];
  if (req.user.franchise_id) {
    sql += ' WHERE i.franchise_id = ?';
    args.push(req.user.franchise_id);
  }
  sql += ' ORDER BY f.franchise_name, p.product_name';
  const [rows] = await db.query(sql, args);
  return req.query.export === 'excel' ? exportExcel(res, rows, 'stock_report') : res.json(rows);
};

exports.paymentReport = async (req, res) => {
  const { startDate, endDate } = req.query;
  const where = [];
  const args = [];
  if (req.user.franchise_id) {
    where.push('s.franchise_id = ?');
    args.push(req.user.franchise_id);
  }
  buildDateFilter(where, args, 's.created_at', startDate, endDate);
  let sql = `SELECT s.invoice_no, f.franchise_name, s.customer_name, s.payment_type, s.total_amount, s.created_at
             FROM sales s
             JOIN franchises f ON f.id = s.franchise_id`;
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY s.created_at DESC';
  const [rows] = await db.query(sql, args);
  return req.query.export === 'excel' ? exportExcel(res, rows, 'payment_report') : res.json(rows);
};


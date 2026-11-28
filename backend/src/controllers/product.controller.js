const db = require('../config/db');

exports.listProducts = async (req, res) => {
  let sql = `SELECT p.id product_id, p.product_name, p.category,
                   pm.id model_id, pm.model_name, pm.size, pm.mrp, pm.selling_price
             FROM products p
             LEFT JOIN product_models pm ON pm.product_id = p.id`;
  const args = [];
  if (req.user.franchise_id) {
    sql = `SELECT DISTINCT p.id product_id, p.product_name, p.category,
                           pm.id model_id, pm.model_name, pm.size, pm.mrp, pm.selling_price
           FROM products p
           JOIN product_models pm ON pm.product_id = p.id
           JOIN inventory i ON i.product_model_id = pm.id
           WHERE i.franchise_id = ?`;
    args.push(req.user.franchise_id);
  }
  sql += ' ORDER BY p.product_name, pm.id';
  const [rows] = await db.query(sql, args);
  res.json(rows);
};

exports.createProduct = async (req, res) => {
  const { product_name, category, models = [] } = req.body;
  if (!product_name || !category || !Array.isArray(models) || models.length === 0) {
    return res.status(400).json({ message: 'Product name, category and at least one model are required' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [product] = await conn.query('INSERT INTO products(product_name,category) VALUES(?,?)', [product_name, category]);
    for (const model of models) {
      if (!model.model_name || Number(model.mrp) < 0 || Number(model.selling_price) < 0) {
        const err = new Error('Valid model_name, mrp and selling_price are required');
        err.status = 400;
        throw err;
      }
      await conn.query(
        'INSERT INTO product_models(product_id,model_name,size,mrp,selling_price) VALUES(?,?,?,?,?)',
        [product.insertId, model.model_name, model.size || '', Number(model.mrp), Number(model.selling_price)]
      );
    }
    await conn.commit();
    res.status(201).json({ id: product.insertId, message: 'Product created' });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

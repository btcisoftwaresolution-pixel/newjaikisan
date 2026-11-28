const router = require('express').Router();
const { auth, allowRoles } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const productController = require('../controllers/product.controller');

router.get('/', auth, asyncHandler(productController.listProducts));
router.post('/', auth, allowRoles('Super Admin', 'Company Admin'), asyncHandler(productController.createProduct));

module.exports = router;

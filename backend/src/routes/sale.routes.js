const router = require('express').Router();
const { auth } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const saleController = require('../controllers/sale.controller');

router.get('/', auth, asyncHandler(saleController.listSales));
router.get('/franchise/:id', auth, asyncHandler(saleController.getFranchiseSales));
router.post('/', auth, asyncHandler(saleController.createSale));
router.get('/:id/invoice.pdf', auth, asyncHandler(saleController.downloadInvoice));
router.get('/:id', auth, asyncHandler(saleController.getSaleById));
router.put('/:id', auth, asyncHandler(saleController.updateSale));
router.delete('/:id', auth, asyncHandler(saleController.deleteSale));

module.exports = router;

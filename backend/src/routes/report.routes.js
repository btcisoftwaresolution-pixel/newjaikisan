const router = require('express').Router();
const { auth } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const reportController = require('../controllers/report.controller');

router.get('/sales', auth, asyncHandler(reportController.salesReport));
router.get('/inventory', auth, asyncHandler(reportController.inventoryReport));
router.get('/transfers', auth, asyncHandler(reportController.transferReport));
router.get('/requests', auth, asyncHandler(reportController.requestReport));
router.get('/movement', auth, asyncHandler(reportController.movementReport));
router.get('/stock', auth, asyncHandler(reportController.stockReport));
router.get('/payments', auth, asyncHandler(reportController.paymentReport));

module.exports = router;

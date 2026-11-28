const router = require('express').Router();
const { auth, allowRoles } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const transferController = require('../controllers/transfer.controller');

router.get('/', auth, asyncHandler(transferController.listTransfers));
router.post('/', auth, allowRoles('Super Admin', 'Company Admin'), asyncHandler(transferController.createTransfer));
router.post('/:id/receive', auth, allowRoles('Super Admin', 'Company Admin', 'Franchise Owner'), asyncHandler(transferController.receiveTransfer));
router.post('/:id/cancel', auth, allowRoles('Super Admin', 'Company Admin'), asyncHandler(transferController.cancelTransfer));
router.get('/:id', auth, asyncHandler(transferController.getTransferById));
router.put('/:id', auth, allowRoles('Super Admin', 'Company Admin'), asyncHandler(transferController.updateTransfer));
router.delete('/:id', auth, allowRoles('Super Admin', 'Company Admin'), asyncHandler(transferController.deleteTransfer));

module.exports = router;

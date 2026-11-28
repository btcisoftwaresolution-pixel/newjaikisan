const router = require('express').Router();
const { auth, allowRoles } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const inventoryController = require('../controllers/inventory.controller');

router.get('/', auth, asyncHandler(inventoryController.listInventory));
router.post('/allocate', auth, allowRoles('Super Admin', 'Company Admin'), asyncHandler(inventoryController.allocateInventory));
router.get('/:id', auth, asyncHandler(inventoryController.getInventoryItem));
router.put('/:id', auth, allowRoles('Super Admin', 'Company Admin'), asyncHandler(inventoryController.updateInventoryItem));
router.delete('/:id', auth, allowRoles('Super Admin', 'Company Admin'), asyncHandler(inventoryController.deleteInventoryItem));

module.exports = router;

const router = require('express').Router();
const { auth, allowRoles } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const franchiseController = require('../controllers/franchise.controller');

router.get('/', auth, asyncHandler(franchiseController.listFranchises));
router.get('/dashboard-summary', auth, allowRoles('Super Admin', 'Company Admin'), asyncHandler(franchiseController.dashboardSummary));
router.get('/dashboard', auth, allowRoles('Super Admin', 'Company Admin'), asyncHandler(franchiseController.dashboardSummary));
router.get('/summary', auth, allowRoles('Super Admin', 'Company Admin'), asyncHandler(franchiseController.dashboardSummary));
router.get('/:id', auth, asyncHandler(franchiseController.getFranchiseDetails));
router.get('/:id/stock', auth, asyncHandler(franchiseController.getFranchiseStock));
router.post('/', auth, allowRoles('Super Admin', 'Company Admin'), asyncHandler(franchiseController.createFranchise));
router.put('/:id', auth, allowRoles('Super Admin', 'Company Admin'), asyncHandler(franchiseController.updateFranchise));
router.delete('/:id', auth, allowRoles('Super Admin', 'Company Admin'), asyncHandler(franchiseController.deleteFranchise));

module.exports = router;

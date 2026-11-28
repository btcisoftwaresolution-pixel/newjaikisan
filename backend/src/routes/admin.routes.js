const router = require('express').Router();
const { auth, allowRoles } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const franchiseController = require('../controllers/franchise.controller');

router.post('/franchises', auth, allowRoles('Super Admin', 'Company Admin'), asyncHandler(franchiseController.createFranchise));

module.exports = router;

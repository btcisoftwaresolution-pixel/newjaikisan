const router = require('express').Router();
const { auth, allowRoles } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const requestController = require('../controllers/request.controller');

router.get('/', auth, asyncHandler(requestController.listRequests));
router.get('/franchise/:id', auth, asyncHandler(requestController.getFranchiseRequests));
router.post('/', auth, asyncHandler(requestController.createRequest));
router.put('/:id/status', auth, allowRoles('Super Admin', 'Company Admin'), asyncHandler(requestController.updateRequestStatus));
router.get('/:id', auth, asyncHandler(requestController.getRequestById));
router.put('/:id', auth, asyncHandler(requestController.updateRequest));
router.delete('/:id', auth, asyncHandler(requestController.deleteRequest));

module.exports = router;

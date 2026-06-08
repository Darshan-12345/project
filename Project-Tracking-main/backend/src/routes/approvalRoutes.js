const express = require('express');
const approvalController = require('../controllers/approvalController');
const { protect } = require('../middleware/auth');
const { managerAndAbove } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { approvalValidator, mongoIdParam } = require('../validators');

const router = express.Router();

router.use(protect);

router.get('/', approvalController.getApprovals);
router.get('/project/:projectId', mongoIdParam('projectId'), validate, approvalController.getApprovalsByProject);
router.post('/', managerAndAbove, approvalValidator, validate, approvalController.createApproval);
router.put('/:id', managerAndAbove, mongoIdParam('id'), validate, approvalController.updateApproval);

module.exports = router;

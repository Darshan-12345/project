const express = require('express');
const milestoneController = require('../controllers/milestoneController');
const { protect } = require('../middleware/auth');
const { managerAndAbove, engineerAndAbove } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { milestoneValidator, mongoIdParam } = require('../validators');

const router = express.Router();

router.use(protect);

router.get('/', milestoneController.getMilestones);
router.get('/:id', mongoIdParam('id'), validate, milestoneController.getMilestone);
router.post('/', managerAndAbove, milestoneValidator, validate, milestoneController.createMilestone);
router.put('/:id', engineerAndAbove, mongoIdParam('id'), validate, milestoneController.updateMilestone);
router.delete('/:id', managerAndAbove, mongoIdParam('id'), validate, milestoneController.deleteMilestone);

module.exports = router;

const express = require('express');
const projectController = require('../controllers/projectController');
const { protect } = require('../middleware/auth');
const { managerAndAbove, adminOnly } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { projectValidator, projectUpdateValidator, mongoIdParam } = require('../validators');

const router = express.Router();

router.use(protect);

router.get('/dashboard-summary', projectController.getDashboardSummary);
router.get('/', projectController.getProjects);
router.get('/:id', mongoIdParam('id'), validate, projectController.getProject);
router.post('/', managerAndAbove, projectValidator, validate, projectController.createProject);
router.put('/:id', managerAndAbove, mongoIdParam('id'), projectUpdateValidator, validate, projectController.updateProject);
router.delete('/:id', adminOnly, mongoIdParam('id'), validate, projectController.deleteProject);

// Lifecycle state machine routes (LC-01 to LC-06)
router.get('/:id/lifecycle-status', mongoIdParam('id'), validate, projectController.getLifecycleStatus);
router.post('/:id/advance-stage', managerAndAbove, mongoIdParam('id'), validate, projectController.advanceStage);
router.post('/:id/regress-stage', managerAndAbove, mongoIdParam('id'), validate, projectController.regressStage);

module.exports = router;

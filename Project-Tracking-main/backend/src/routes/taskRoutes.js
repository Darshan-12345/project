const express = require('express');
const taskController = require('../controllers/taskController');
const { protect } = require('../middleware/auth');
const { engineerAndAbove, managerAndAbove } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { taskValidator, mongoIdParam } = require('../validators');

const router = express.Router();

router.use(protect);

router.get('/', taskController.getTasks);
router.get('/:id', mongoIdParam('id'), validate, taskController.getTask);
router.post('/', engineerAndAbove, taskValidator, validate, taskController.createTask);
router.put('/:id', engineerAndAbove, mongoIdParam('id'), validate, taskController.updateTask);
router.delete('/:id', managerAndAbove, mongoIdParam('id'), validate, taskController.deleteTask);

module.exports = router;

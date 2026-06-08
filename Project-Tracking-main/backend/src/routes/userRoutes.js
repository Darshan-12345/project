const express = require('express');
const userController = require('../controllers/userController');
const { protect } = require('../middleware/auth');
const { adminOnly, managerAndAbove } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { userValidator, mongoIdParam } = require('../validators');

const router = express.Router();

router.use(protect);

router.get('/', managerAndAbove, userController.getUsers);
router.get('/:id', mongoIdParam('id'), validate, userController.getUser);
router.post('/', adminOnly, userValidator, validate, userController.createUser);
router.put('/:id', adminOnly, mongoIdParam('id'), validate, userController.updateUser);
router.delete('/:id', adminOnly, mongoIdParam('id'), validate, userController.deleteUser);

module.exports = router;

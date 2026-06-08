const express = require('express');
const resourceController = require('../controllers/resourceController');
const { protect } = require('../middleware/auth');
const { inventoryAndAbove, adminOnly } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { resourceValidator, mongoIdParam } = require('../validators');

const router = express.Router();

router.use(protect);

router.get('/', resourceController.getResources);
router.get('/:id', mongoIdParam('id'), validate, resourceController.getResource);
router.post('/', inventoryAndAbove, resourceValidator, validate, resourceController.createResource);
router.put('/:id', inventoryAndAbove, mongoIdParam('id'), validate, resourceController.updateResource);
router.delete('/:id', adminOnly, mongoIdParam('id'), validate, resourceController.deleteResource);

module.exports = router;

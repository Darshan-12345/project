const express = require('express');
const documentController = require('../controllers/documentController');
const upload = require('../config/multer');
const { protect } = require('../middleware/auth');
const { engineerAndAbove } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { documentUploadValidator, mongoIdParam } = require('../validators');

const router = express.Router();

router.use(protect);

router.post(
  '/upload',
  engineerAndAbove,
  upload.single('file'),
  documentUploadValidator,
  validate,
  documentController.uploadDocument
);
router.get('/:projectId', mongoIdParam('projectId'), validate, documentController.getDocumentsByProject);
router.delete('/:id', engineerAndAbove, mongoIdParam('id'), validate, documentController.deleteDocument);

module.exports = router;

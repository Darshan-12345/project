const fs = require('fs');
const path = require('path');
const Document = require('../models/Document');
const { sendSuccess, sendError } = require('../utils/helpers');

const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return sendError(res, 'No file uploaded', 400);
    }

    const document = await Document.create({
      projectId: req.body.projectId,
      documentType: req.body.documentType,
      uploadedBy: req.user._id,
      fileName: req.file.originalname,
      filePath: `/uploads/${req.file.filename}`,
    });

    const populated = await Document.findById(document._id)
      .populate('projectId', 'projectId projectName')
      .populate('uploadedBy', 'name email');

    return sendSuccess(res, 'Document uploaded', { document: populated }, 201);
  } catch (error) {
    if (req.file) {
      fs.unlink(path.join(__dirname, '../../uploads', req.file.filename), () => {});
    }
    return sendError(res, error.message, 400);
  }
};

const getDocumentsByProject = async (req, res) => {
  try {
    const documents = await Document.find({ projectId: req.params.projectId })
      .populate('uploadedBy', 'name email')
      .sort({ uploadedAt: -1 });

    return sendSuccess(res, 'Documents retrieved', { documents });
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

const deleteDocument = async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document) return sendError(res, 'Document not found', 404);

    const filePath = path.join(__dirname, '../..', document.filePath);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    await Document.findByIdAndDelete(req.params.id);
    return sendSuccess(res, 'Document deleted');
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

module.exports = { uploadDocument, getDocumentsByProject, deleteDocument };

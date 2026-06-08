const Task = require('../models/Task');
const { sendSuccess, sendError } = require('../utils/helpers');

const getTasks = async (req, res) => {
  try {
    const query = {};
    if (req.query.projectId) query.projectId = req.query.projectId;
    if (req.query.status) query.status = req.query.status;
    if (req.query.priority) query.priority = req.query.priority;
    if (req.query.assignedTo) query.assignedTo = req.query.assignedTo;

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const [tasks, total] = await Promise.all([
      Task.find(query)
        .populate('projectId', 'projectId projectName')
        .populate('assignedTo', 'name email role')
        .sort({ deadline: 1 })
        .skip(skip)
        .limit(limit),
      Task.countDocuments(query),
    ]);

    return sendSuccess(res, 'Tasks retrieved', {
      tasks,
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

const getTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id)
      .populate('projectId', 'projectId projectName')
      .populate('assignedTo', 'name email role');

    if (!task) return sendError(res, 'Task not found', 404);
    return sendSuccess(res, 'Task retrieved', { task });
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

const createTask = async (req, res) => {
  try {
    const task = await Task.create(req.body);
    const populated = await Task.findById(task._id)
      .populate('projectId', 'projectId projectName')
      .populate('assignedTo', 'name email role');

    return sendSuccess(res, 'Task created', { task: populated }, 201);
  } catch (error) {
    return sendError(res, error.message, 400);
  }
};

const updateTask = async (req, res) => {
  try {
    const task = await Task.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    })
      .populate('projectId', 'projectId projectName')
      .populate('assignedTo', 'name email role');

    if (!task) return sendError(res, 'Task not found', 404);
    return sendSuccess(res, 'Task updated', { task });
  } catch (error) {
    return sendError(res, error.message, 400);
  }
};

const deleteTask = async (req, res) => {
  try {
    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) return sendError(res, 'Task not found', 404);
    return sendSuccess(res, 'Task deleted');
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

// ─── Comments ────────────────────────────────────────────────────────────────

const addComment = async (req, res) => {
  try {
    const { body: commentBody } = req.body;
    if (!commentBody || !commentBody.trim()) {
      return sendError(res, 'Comment body is required', 400);
    }

    const task = await Task.findById(req.params.id);
    if (!task) return sendError(res, 'Task not found', 404);

    const comment = {
      authorId: req.user._id,
      authorName: req.user.name,
      authorRole: req.user.role,
      body: commentBody.trim(),
    };

    task.comments.push(comment);
    await task.save();

    const newComment = task.comments[task.comments.length - 1];
    return sendSuccess(res, 'Comment added', { comment: newComment }, 201);
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

const deleteComment = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return sendError(res, 'Task not found', 404);

    const comment = task.comments.id(req.params.commentId);
    if (!comment) return sendError(res, 'Comment not found', 404);

    // Only the author or an admin can delete
    const isOwner = comment.authorId && comment.authorId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'Super Admin';
    if (!isOwner && !isAdmin) {
      return sendError(res, 'Not authorized to delete this comment', 403);
    }

    comment.deleteOne();
    await task.save();
    return sendSuccess(res, 'Comment deleted');
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

// ─── Attachments ─────────────────────────────────────────────────────────────

const addAttachment = async (req, res) => {
  try {
    if (!req.file) return sendError(res, 'No file uploaded', 400);

    const task = await Task.findById(req.params.id);
    if (!task) return sendError(res, 'Task not found', 404);

    const attachment = {
      fileName: req.file.originalname,
      filePath: `/uploads/${req.file.filename}`,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      uploadedBy: req.user._id,
    };

    task.attachments.push(attachment);
    await task.save();

    const newAttachment = task.attachments[task.attachments.length - 1];
    return sendSuccess(res, 'Attachment uploaded', { attachment: newAttachment }, 201);
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

const deleteAttachment = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return sendError(res, 'Task not found', 404);

    const attachment = task.attachments.id(req.params.attachmentId);
    if (!attachment) return sendError(res, 'Attachment not found', 404);

    attachment.deleteOne();
    await task.save();
    return sendSuccess(res, 'Attachment removed');
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

module.exports = {
  getTasks,
  getTask,
  createTask,
  updateTask,
  deleteTask,
  addComment,
  deleteComment,
  addAttachment,
  deleteAttachment,
};

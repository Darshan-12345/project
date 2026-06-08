const mongoose = require('mongoose');
const { TASK_PRIORITY, TASK_STATUS } = require('../utils/constants');

const commentSchema = new mongoose.Schema(
  {
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorName: { type: String, required: true, trim: true },
    authorRole: { type: String, trim: true, default: 'Team' },
    body: { type: String, required: true, trim: true },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: false } }
);

const attachmentSchema = new mongoose.Schema(
  {
    fileName: { type: String, required: true, trim: true },
    filePath: { type: String, required: true },
    fileSize: { type: Number, default: 0 },    // in bytes
    mimeType: { type: String, default: 'application/octet-stream' },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    uploadedAt: { type: Date, default: Date.now },
  }
);

const taskSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
    },
    taskName: {
      type: String,
      required: [true, 'Task name is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    priority: {
      type: String,
      enum: TASK_PRIORITY,
      default: 'Medium',
    },
    status: {
      type: String,
      enum: TASK_STATUS,
      default: 'Pending',
    },
    deadline: {
      type: Date,
      required: [true, 'Deadline is required'],
    },
    completedDate: {
      type: Date,
    },
    comments: [commentSchema],
    attachments: [attachmentSchema],
  },
  {
    timestamps: true,
  }
);

taskSchema.pre('save', function setCompletedDate(next) {
  if (this.status === 'Completed' && !this.completedDate) {
    this.completedDate = new Date();
  }
  if (this.status !== 'Completed') {
    this.completedDate = undefined;
  }
  next();
});

module.exports = mongoose.model('Task', taskSchema);

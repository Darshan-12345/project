const mongoose = require('mongoose');
const { APPROVAL_TYPES, APPROVAL_STATUS } = require('../utils/constants');

const approvalSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
    },
    approvalType: {
      type: String,
      enum: APPROVAL_TYPES,
      required: [true, 'Approval type is required'],
    },
    status: {
      type: String,
      enum: APPROVAL_STATUS,
      default: 'Pending',
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

approvalSchema.index({ projectId: 1, approvalType: 1 });

module.exports = mongoose.model('Approval', approvalSchema);

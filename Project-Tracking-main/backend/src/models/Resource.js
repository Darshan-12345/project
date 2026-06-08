const mongoose = require('mongoose');
const { RESOURCE_TYPES } = require('../utils/constants');

const resourceSchema = new mongoose.Schema(
  {
    resourceType: {
      type: String,
      enum: RESOURCE_TYPES,
      required: [true, 'Resource type is required'],
    },
    resourceName: {
      type: String,
      required: [true, 'Resource name is required'],
      trim: true,
    },
    availability: {
      type: String,
      enum: ['Available', 'Assigned', 'Maintenance', 'Unavailable'],
      default: 'Available',
    },
    assignedProject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
    },
    utilizationPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Resource', resourceSchema);

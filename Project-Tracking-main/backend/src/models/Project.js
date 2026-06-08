const mongoose = require('mongoose');
const { PROJECT_STATUS, HEALTH_STATUS } = require('../utils/constants');
const { calculateDelayDays, calculateHealthStatus } = require('../utils/helpers');

const projectSchema = new mongoose.Schema(
  {
    projectId: {
      type: String,
      unique: true,
      required: true,
    },
    projectName: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
    },
    clientName: {
      type: String,
      required: [true, 'Client name is required'],
      trim: true,
    },
    projectType: {
      type: String,
      enum: ['Residential', 'Commercial', 'Industrial'],
      default: 'Residential',
    },
    capacityKW: {
      type: Number,
      required: [true, 'Capacity is required'],
      min: [0.1, 'Capacity must be greater than 0'],
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: PROJECT_STATUS,
      default: 'Planning',
    },
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    managerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    expectedEndDate: {
      type: Date,
      required: [true, 'Expected end date is required'],
    },
    actualEndDate: {
      type: Date,
    },
    delayDays: {
      type: Number,
      default: 0,
    },
    healthStatus: {
      type: String,
      enum: HEALTH_STATUS,
      default: 'Green',
    },
    budget: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
  }
);

projectSchema.pre('save', function updateHealthMetrics(next) {
  this.delayDays = calculateDelayDays(this.expectedEndDate, this.actualEndDate, this.status);
  this.healthStatus = calculateHealthStatus(this.delayDays);
  next();
});

projectSchema.pre('findOneAndUpdate', function updateHealthOnUpdate(next) {
  const update = this.getUpdate();
  const $set = update.$set || update;

  if ($set.expectedEndDate || $set.actualEndDate || $set.status) {
    this.model.findOne(this.getQuery()).then((doc) => {
      if (doc) {
        const expectedEndDate = $set.expectedEndDate || doc.expectedEndDate;
        const actualEndDate = $set.actualEndDate !== undefined ? $set.actualEndDate : doc.actualEndDate;
        const status = $set.status || doc.status;
        const delayDays = calculateDelayDays(expectedEndDate, actualEndDate, status);
        if (!update.$set) update.$set = {};
        update.$set.delayDays = delayDays;
        update.$set.healthStatus = calculateHealthStatus(delayDays);
      }
      next();
    }).catch(next);
  } else {
    next();
  }
});

module.exports = mongoose.model('Project', projectSchema);

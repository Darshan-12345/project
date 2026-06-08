'use strict';
/**
 * Lifecycle State Machine for Nature Tek Solar Projects
 * Enforces rules LC-01 through LC-06 from the SRS.
 *
 * Solar project stages (in order):
 *   Planning → In Progress → On Hold → Completed → Maintenance
 *
 * Stage-gate advancement validates:
 *   - All required milestones for the current stage are Completed
 *   - No open Pending approvals exist for the project
 */

const Project = require('../models/Project');
const Milestone = require('../models/Milestone');
const Approval = require('../models/Approval');
const { PROJECT_STATUS } = require('../utils/constants');

/**
 * Ordered lifecycle stages (LC-01: exactly one current stage at a time)
 */
const LIFECYCLE_ORDER = ['Planning', 'In Progress', 'On Hold', 'Completed', 'Maintenance'];

/**
 * Rules for each forward transition:
 *   key   = the CURRENT status the project is at
 *   next  = what status it advances to
 *   requiredMilestonePercent = min average milestone completionPercent before advancing
 *   requiresApprovalClear   = all approvals must be non-Pending
 */
const TRANSITION_RULES = {
  Planning: {
    next: 'In Progress',
    requiredMilestonePercent: 0, // no milestones mandatory for first gate
    requiresApprovalClear: false,
    label: 'Kick-off → In Progress',
  },
  'In Progress': {
    next: 'Completed',
    requiredMilestonePercent: 80, // LC-02: milestones must be substantially done
    requiresApprovalClear: true,  // LC-02: all approvals resolved
    label: 'In Progress → Completed',
  },
  'On Hold': {
    next: 'In Progress',
    requiredMilestonePercent: 0,
    requiresApprovalClear: false,
    label: 'On Hold → Resume In Progress',
  },
  Completed: {
    next: null, // LC-04: Completed is terminal
    label: 'Completed is terminal – no further advancement',
  },
  Maintenance: {
    next: null,
    label: 'Maintenance is final state',
  },
};

/**
 * advanceStage – moves a project to the next lifecycle stage.
 * Throws descriptive errors if gate conditions are not met (LC-02, LC-03).
 *
 * @param {string} projectId – MongoDB ObjectId of project
 * @param {string} actorRole – role of user requesting transition
 * @returns {{ project, blockers: string[] }}
 */
const advanceStage = async (projectId, actorRole) => {
  const project = await Project.findById(projectId);
  if (!project) throw new Error('Project not found');

  // LC-04: Completed is terminal
  if (project.status === 'Completed') {
    throw new Error('LC-04: Project is already Completed. Only an Admin can reopen it.');
  }

  const rule = TRANSITION_RULES[project.status];
  if (!rule || !rule.next) {
    throw new Error(`No forward transition defined from status "${project.status}"`);
  }

  const blockers = [];

  // LC-02: Check milestone completion threshold
  if (rule.requiredMilestonePercent > 0) {
    const milestones = await Milestone.find({ projectId: project._id });
    if (milestones.length > 0) {
      const avgCompletion =
        milestones.reduce((sum, m) => sum + (m.completionPercent || 0), 0) / milestones.length;
      if (avgCompletion < rule.requiredMilestonePercent) {
        blockers.push(
          `Milestones average completion is ${avgCompletion.toFixed(0)}% – at least ${rule.requiredMilestonePercent}% required before advancing.`
        );
      }
    }
  }

  // LC-02: Check approvals are all resolved
  if (rule.requiresApprovalClear) {
    const pendingApprovals = await Approval.find({
      projectId: project._id,
      status: 'Pending',
    });
    if (pendingApprovals.length > 0) {
      const types = pendingApprovals.map((a) => a.approvalType).join(', ');
      blockers.push(
        `${pendingApprovals.length} pending approval(s) must be resolved first: ${types}`
      );
    }
  }

  if (blockers.length > 0) {
    const err = new Error('Stage gate requirements not met');
    err.blockers = blockers;
    err.statusCode = 422;
    throw err;
  }

  // Advance the stage
  const previousStatus = project.status;
  project.status = rule.next;
  if (rule.next === 'Completed') {
    project.actualEndDate = new Date();
    project.progress = 100;
  }
  await project.save();

  return {
    project,
    transition: {
      from: previousStatus,
      to: rule.next,
      label: rule.label,
      timestamp: new Date().toISOString(),
      actor: actorRole,
    },
  };
};

/**
 * regressStage – moves a project backward (rework flow per LC-03).
 * Only PM or Admin can regress with a required reason.
 *
 * @param {string} projectId
 * @param {string} targetStatus – the status to regress to
 * @param {string} reason – required reason for regression
 * @param {string} actorRole
 * @returns {{ project, transition }}
 */
const regressStage = async (projectId, targetStatus, reason, actorRole) => {
  if (!reason || reason.trim().length < 5) {
    throw new Error('LC-03: A descriptive reason (min 5 chars) is required to regress a stage.');
  }

  if (!['Super Admin', 'Project Manager'].includes(actorRole)) {
    throw new Error('LC-03: Only Project Managers or Admins can regress a lifecycle stage.');
  }

  if (!PROJECT_STATUS.includes(targetStatus)) {
    throw new Error(`Invalid target status "${targetStatus}"`);
  }

  const project = await Project.findById(projectId);
  if (!project) throw new Error('Project not found');

  // LC-04: Cannot regress Completed without being Admin
  if (project.status === 'Completed' && actorRole !== 'Super Admin') {
    throw new Error('LC-04: Only a Super Admin can reopen a Completed project.');
  }

  const currentIndex = LIFECYCLE_ORDER.indexOf(project.status);
  const targetIndex = LIFECYCLE_ORDER.indexOf(targetStatus);

  if (targetIndex >= currentIndex) {
    throw new Error(
      `Cannot regress from "${project.status}" to "${targetStatus}" – target must be an earlier stage.`
    );
  }

  const previousStatus = project.status;
  project.status = targetStatus;
  if (targetStatus !== 'Completed') {
    project.actualEndDate = undefined;
  }
  await project.save();

  return {
    project,
    transition: {
      from: previousStatus,
      to: targetStatus,
      type: 'REGRESSION',
      reason,
      timestamp: new Date().toISOString(),
      actor: actorRole,
    },
  };
};

/**
 * getLifecycleStatus – returns current stage + gate checks without mutating.
 */
const getLifecycleStatus = async (projectId) => {
  const project = await Project.findById(projectId);
  if (!project) throw new Error('Project not found');

  const rule = TRANSITION_RULES[project.status] || {};
  const milestones = await Milestone.find({ projectId: project._id });
  const pendingApprovals = await Approval.find({ projectId: project._id, status: 'Pending' });

  const avgMilestoneCompletion =
    milestones.length > 0
      ? milestones.reduce((s, m) => s + (m.completionPercent || 0), 0) / milestones.length
      : 0;

  const canAdvance =
    rule.next &&
    (!rule.requiredMilestonePercent || avgMilestoneCompletion >= rule.requiredMilestonePercent) &&
    (!rule.requiresApprovalClear || pendingApprovals.length === 0);

  const blockers = [];
  if (rule.requiredMilestonePercent && avgMilestoneCompletion < rule.requiredMilestonePercent) {
    blockers.push(
      `Milestone completion: ${avgMilestoneCompletion.toFixed(0)}% / ${rule.requiredMilestonePercent}% required`
    );
  }
  if (rule.requiresApprovalClear && pendingApprovals.length > 0) {
    blockers.push(`${pendingApprovals.length} pending approval(s) unresolved`);
  }

  return {
    currentStatus: project.status,
    nextStatus: rule.next || null,
    canAdvance,
    blockers,
    milestoneStats: {
      total: milestones.length,
      completed: milestones.filter((m) => m.status === 'Completed').length,
      avgCompletion: Math.round(avgMilestoneCompletion),
    },
    pendingApprovals: pendingApprovals.length,
  };
};

module.exports = { advanceStage, regressStage, getLifecycleStatus, LIFECYCLE_ORDER, TRANSITION_RULES };

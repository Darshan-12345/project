const ROLES = {
  SUPER_ADMIN: 'Super Admin',
  PROJECT_MANAGER: 'Project Manager',
  SITE_ENGINEER: 'Site Engineer',
  TECHNICIAN: 'Technician',
  INVENTORY_MANAGER: 'Inventory Manager',
  CLIENT: 'Client',
};

const PROJECT_STATUS = ['Planning', 'In Progress', 'On Hold', 'Completed', 'Maintenance'];
const HEALTH_STATUS = ['Green', 'Yellow', 'Red'];
const TASK_PRIORITY = ['Low', 'Medium', 'High', 'Critical'];
const TASK_STATUS = ['Pending', 'In Progress', 'Completed', 'Blocked'];
const MILESTONE_STATUS = ['Pending', 'In Progress', 'Completed', 'Overdue'];
const DOCUMENT_TYPES = [
  'Site Survey Report',
  'Design Drawing',
  'Customer Agreement',
  'Government Approval',
  'Installation Report',
  'Completion Certificate',
];
const APPROVAL_TYPES = [
  'Site Survey Approval',
  'Design Approval',
  'Material Dispatch Approval',
  'Final Closure Approval',
];
const APPROVAL_STATUS = ['Pending', 'Approved', 'Rejected'];
const RESOURCE_TYPES = ['Engineer', 'Supervisor', 'Installation Team', 'Vehicle', 'Equipment', 'Tool'];
const USER_STATUS = ['Active', 'Inactive', 'Suspended'];
const APPROVAL_WORKFLOW = [
  'Site Survey Approval',
  'Design Approval',
  'Material Dispatch Approval',
  'Final Closure Approval',
];

module.exports = {
  ROLES,
  PROJECT_STATUS,
  HEALTH_STATUS,
  TASK_PRIORITY,
  TASK_STATUS,
  MILESTONE_STATUS,
  DOCUMENT_TYPES,
  APPROVAL_TYPES,
  APPROVAL_STATUS,
  RESOURCE_TYPES,
  USER_STATUS,
  APPROVAL_WORKFLOW,
};

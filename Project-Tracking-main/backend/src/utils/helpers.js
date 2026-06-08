/**
 * Calculate delay days: actualEndDate - expectedEndDate
 * For active projects without actualEndDate, compare today vs expectedEndDate
 */
const calculateDelayDays = (expectedEndDate, actualEndDate, status) => {
  if (!expectedEndDate) return 0;

  const expected = new Date(expectedEndDate);
  expected.setHours(0, 0, 0, 0);

  let endDate;
  if (actualEndDate) {
    endDate = new Date(actualEndDate);
  } else if (status === 'Completed') {
    endDate = new Date();
  } else {
    endDate = new Date();
  }
  endDate.setHours(0, 0, 0, 0);

  const diffMs = endDate.getTime() - expected.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  return Math.max(0, diffDays);
};

/**
 * Project health based on delay days
 * delayDays == 0 -> Green
 * delayDays <= 5 -> Yellow
 * delayDays > 5 -> Red
 */
const calculateHealthStatus = (delayDays) => {
  if (delayDays === 0) return 'Green';
  if (delayDays <= 5) return 'Yellow';
  return 'Red';
};

const sendSuccess = (res, message, data = {}, statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
};

const sendError = (res, message, statusCode = 400) => {
  return res.status(statusCode).json({
    success: false,
    message,
  });
};

const generateProjectId = async (Project) => {
  const count = await Project.countDocuments();
  const year = new Date().getFullYear();
  return `PRJ-${year}-${String(count + 1).padStart(3, '0')}`;
};

module.exports = {
  calculateDelayDays,
  calculateHealthStatus,
  sendSuccess,
  sendError,
  generateProjectId,
};

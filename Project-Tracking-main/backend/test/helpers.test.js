const test = require('node:test');
const assert = require('node:assert/strict');
const {
  calculateDelayDays,
  calculateHealthStatus,
  sendSuccess,
  sendError,
} = require('../src/utils/helpers');

test('calculateDelayDays returns zero when project is not late', () => {
  assert.equal(
    calculateDelayDays('2026-06-10', '2026-06-08', 'Completed'),
    0
  );
});

test('calculateHealthStatus maps delay bands', () => {
  assert.equal(calculateHealthStatus(0), 'Green');
  assert.equal(calculateHealthStatus(3), 'Yellow');
  assert.equal(calculateHealthStatus(8), 'Red');
});

test('sendSuccess and sendError use the shared response envelope', () => {
  const successResponse = captureResponse();
  sendSuccess(successResponse, 'ok', { value: 1 }, 201);
  assert.deepEqual(successResponse.body, {
    success: true,
    message: 'ok',
    data: { value: 1 },
  });
  assert.equal(successResponse.statusCode, 201);

  const errorResponse = captureResponse();
  sendError(errorResponse, 'bad', 422);
  assert.deepEqual(errorResponse.body, { success: false, message: 'bad' });
  assert.equal(errorResponse.statusCode, 422);
});

function captureResponse() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

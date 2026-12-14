function sendSuccess(res, { statusCode = 200, data = null, message = 'Success', meta = undefined } = {}) {
  const payload = {
    success: true,
    data,
    message,
  };
  if (meta !== undefined) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
}

function sendError(res, { statusCode = 500, message = 'Internal server error', data = null } = {}) {
  return res.status(statusCode).json({
    success: false,
    data,
    message,
  });
}

module.exports = { sendSuccess, sendError };

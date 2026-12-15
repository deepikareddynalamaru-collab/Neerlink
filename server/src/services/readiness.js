const { sendSuccess, sendError } = require('../utils/apiResponse');

function readiness(connection) {
  return async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    let ready = false;
    if (connection.readyState === 1) {
      try {
        const reply = await connection.db.command({ ping: 1 }, { timeoutMS: 2000 });
        ready = reply.ok === 1;
      } catch {
        // Keep driver errors and connection details out of public responses.
      }
    }
    if (!ready) {
      return sendError(res, { statusCode: 503, message: 'Database unavailable' });
    }
    return sendSuccess(res, { data: { status: 'ready' } });
  };
}

module.exports = readiness;

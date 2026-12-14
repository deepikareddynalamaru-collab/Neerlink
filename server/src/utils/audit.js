const AuditLog = require('../models/AuditLog');

async function recordAudit({ actor, action, target, targetId = null, meta = {} }) {
  if (!actor) return null;
  try {
    return await AuditLog.create({
      actor,
      action,
      target,
      targetId,
      meta,
    });
  } catch (err) {
    console.error('Failed to record audit log:', err.message);
    return null;
  }
}

module.exports = { recordAudit };

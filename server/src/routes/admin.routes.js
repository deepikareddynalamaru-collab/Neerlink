const express = require('express');
const { z } = require('zod');
const { User, AuditLog } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { recordAudit } = require('../utils/audit');

const router = express.Router();

// In-memory system settings with sensible defaults (persisted for runtime; documented in README)
const systemSettings = {
  orderExpiryMinutes: 30,
  qualityReportValidityDays: 30,
  autoFlagViolationThreshold: 3,
  amberThresholdPercent: 10,
  maintenanceMode: false,
};

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(100),
  phone: z.string().trim().max(20).optional().default(''),
  role: z.enum(['CITIZEN', 'SUPPLIER', 'OFFICIAL', 'ADMIN']),
});

const patchUserSchema = z.object({
  role: z.enum(['CITIZEN', 'SUPPLIER', 'OFFICIAL', 'ADMIN']).optional(),
  isActive: z.boolean().optional(),
});

const patchSettingsSchema = z.object({
  orderExpiryMinutes: z.coerce.number().int().min(5).max(180).optional(),
  qualityReportValidityDays: z.coerce.number().int().min(7).max(180).optional(),
  autoFlagViolationThreshold: z.coerce.number().int().min(1).max(20).optional(),
  amberThresholdPercent: z.coerce.number().min(1).max(50).optional(),
  maintenanceMode: z.boolean().optional(),
});

router.use(authenticate, authorize('ADMIN'));

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const { role, search, isActive } = req.query;
    const filter = {};
    if (role && role !== 'ALL') filter.role = role;
    if (isActive === 'true') filter.isActive = true;
    if (isActive === 'false') filter.isActive = false;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const { page, limit, skip } = parsePagination(req.query, 25, 100);
    const [users, total] = await Promise.all([
      User.find(filter)
        .select('-passwordHash -refreshTokenHash')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      User.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Users retrieved',
      data: users,
      meta: buildPaginationMeta(total, page, limit),
    });
  })
);

router.post(
  '/users',
  validate({ body: createUserSchema }),
  asyncHandler(async (req, res) => {
    const { name, email, password, phone, role } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      throw new ApiError(409, 'Email already registered');
    }

    const passwordHash = await User.hashPassword(password);
    const user = await User.create({ name, email, passwordHash, phone, role });

    await recordAudit({
      actor: req.user.id,
      action: 'USER_CREATED_BY_ADMIN',
      target: 'User',
      targetId: user._id,
      meta: { email, role },
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: `${role} user created`,
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        isActive: user.isActive,
      },
    });
  })
);

router.patch(
  '/users/:id',
  validate({ body: patchUserSchema }),
  asyncHandler(async (req, res) => {
    const targetUser = await User.findById(req.params.id).select('-passwordHash -refreshTokenHash');
    if (!targetUser) {
      throw new ApiError(404, 'User not found');
    }

    const changes = {};
    if (req.body.role !== undefined && req.body.role !== targetUser.role) {
      changes.previousRole = targetUser.role;
      changes.newRole = req.body.role;
      targetUser.role = req.body.role;
    }
    if (req.body.isActive !== undefined && req.body.isActive !== targetUser.isActive) {
      changes.previousActive = targetUser.isActive;
      changes.newActive = req.body.isActive;
      targetUser.isActive = req.body.isActive;
    }

    await targetUser.save();

    if (Object.keys(changes).length > 0) {
      await recordAudit({
        actor: req.user.id,
        action: changes.newRole ? 'USER_ROLE_CHANGED' : 'USER_STATUS_CHANGED',
        target: 'User',
        targetId: targetUser._id,
        meta: { targetEmail: targetUser.email, ...changes },
      });
    }

    return sendSuccess(res, {
      message: 'User updated',
      data: targetUser,
    });
  })
);

router.get(
  '/audit-logs',
  asyncHandler(async (req, res) => {
    const { action } = req.query;
    const filter = {};
    if (action && action !== 'ALL') {
      filter.action = action;
    }

    const { page, limit, skip } = parsePagination(req.query, 30, 100);
    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('actor', 'name email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      AuditLog.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Audit logs retrieved',
      data: logs,
      meta: buildPaginationMeta(total, page, limit),
    });
  })
);

router.get(
  '/settings',
  asyncHandler(async (req, res) => {
    return sendSuccess(res, {
      message: 'System settings retrieved',
      data: systemSettings,
    });
  })
);

router.patch(
  '/settings',
  validate({ body: patchSettingsSchema }),
  asyncHandler(async (req, res) => {
    Object.assign(systemSettings, req.body);
    await recordAudit({
      actor: req.user.id,
      action: 'SYSTEM_SETTINGS_UPDATED',
      target: 'SystemSettings',
      meta: req.body,
    });
    return sendSuccess(res, {
      message: 'System settings updated',
      data: systemSettings,
    });
  })
);

module.exports = router;

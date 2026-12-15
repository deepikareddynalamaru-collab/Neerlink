const express = require('express');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { z } = require('zod');
const env = require('../config/env');
const { User, SupplierProfile } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { loginLimiter, accountLoginLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function generateTokens(user) {
  const accessToken = jwt.sign(
    { sub: user._id.toString(), role: user.role, email: user.email },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpires }
  );
  const refreshToken = jwt.sign(
    { sub: user._id.toString(), role: user.role, type: 'refresh' },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpires }
  );
  return { accessToken, refreshToken };
}

function setRefreshCookie(res, refreshToken) {
  res.cookie('neerlink_refresh', refreshToken, {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
  phone: z
    .string()
    .trim()
    .transform((val) => val.replace(/[\s()-]+/g, ''))
    .refine((val) => val === '' || /^\+?\d{10,15}$/.test(val), {
      message: 'Phone number must be 10 to 15 digits',
    })
    .optional()
    .default(''),
  role: z.enum(['CITIZEN', 'SUPPLIER', 'OFFICIAL', 'ADMIN']).optional().default('CITIZEN'),
});

const ROLE_LABELS = {
  CITIZEN: 'Citizen',
  SUPPLIER: 'Supplier',
  OFFICIAL: 'Official',
  ADMIN: 'Admin',
};

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
  selectedRole: z.enum(['CITIZEN', 'SUPPLIER', 'OFFICIAL', 'ADMIN']).optional(),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(20).optional(),
});

router.post(
  '/register',
  validate({ body: registerSchema }),
  asyncHandler(async (req, res) => {
    const { name, email, password, phone, role } = req.body;

    if (role === 'OFFICIAL' || role === 'ADMIN') {
      throw new ApiError(403, 'Cannot self-register as Official or Admin');
    }

    const existing = await User.findOne({ email });
    if (existing) {
      throw new ApiError(409, 'An account with this email already exists');
    }

    const passwordHash = await User.hashPassword(password);
    const user = await User.create({
      name,
      email,
      passwordHash,
      phone,
      role,
    });

    const { accessToken, refreshToken } = generateTokens(user);
    user.refreshTokenHash = hashToken(refreshToken);
    await user.save();

    setRefreshCookie(res, refreshToken);

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Registration successful',
      data: {
        accessToken,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
        },
      },
    });
  })
);

router.post(
  '/login',
  loginLimiter,
  accountLoginLimiter,
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const { email, password, selectedRole } = req.body;
    const user = await User.findOne({ email }).select('+passwordHash +refreshTokenHash');

    if (!user || !(await user.comparePassword(password))) {
      throw new ApiError(401, 'Invalid email or password');
    }

    if (!user.isActive) {
      throw new ApiError(403, 'Your account has been deactivated. Contact an administrator.');
    }

    if (selectedRole && user.role !== selectedRole) {
      throw new ApiError(
        403,
        `You selected ${ROLE_LABELS[selectedRole]}, but these credentials belong to a ${ROLE_LABELS[user.role]} account. Please select the correct role.`
      );
    }

    const { accessToken, refreshToken } = generateTokens(user);
    user.refreshTokenHash = hashToken(refreshToken);
    await user.save();

    setRefreshCookie(res, refreshToken);

    let supplierProfile = null;
    if (user.role === 'SUPPLIER') {
      supplierProfile = await SupplierProfile.findOne({ user: user._id }).select(
        'businessName status violationCount isFlaggedForReview'
      );
    }

    return sendSuccess(res, {
      message: 'Login successful',
      data: {
        accessToken,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
          supplierProfile,
        },
      },
    });
  })
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const token = req.cookies?.neerlink_refresh;
    if (!token) {
      throw new ApiError(401, 'Refresh token missing');
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtRefreshSecret);
    } catch {
      throw new ApiError(401, 'Invalid or expired refresh token');
    }

    const user = await User.findById(decoded.sub).select('+refreshTokenHash');
    if (!user || !user.isActive || user.refreshTokenHash !== hashToken(token)) {
      throw new ApiError(401, 'Refresh token revoked or invalid');
    }

    const { accessToken, refreshToken: newRefreshToken } = generateTokens(user);
    user.refreshTokenHash = hashToken(newRefreshToken);
    await user.save();

    setRefreshCookie(res, newRefreshToken);

    return sendSuccess(res, {
      message: 'Token refreshed',
      data: {
        accessToken,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
        },
      },
    });
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const token = req.cookies?.neerlink_refresh;
    if (token) {
      try {
        const decoded = jwt.verify(token, env.jwtRefreshSecret);
        await User.findByIdAndUpdate(decoded.sub, { refreshTokenHash: null });
      } catch {
        // ignore invalid cookie during logout
      }
    }
    res.clearCookie('neerlink_refresh', {
      httpOnly: true,
      secure: env.nodeEnv === 'production',
      sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
      path: '/',
    });
    return sendSuccess(res, { message: 'Logged out successfully' });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.id).select('-passwordHash -refreshTokenHash');
    let supplierProfile = null;
    if (user.role === 'SUPPLIER') {
      supplierProfile = await SupplierProfile.findOne({ user: user._id }).populate('zones', 'name ward');
    }
    return sendSuccess(res, {
      message: 'Current user fetched',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
          isActive: user.isActive,
          createdAt: user.createdAt,
          supplierProfile,
        },
      },
    });
  })
);

router.patch(
  '/me',
  authenticate,
  validate({ body: updateProfileSchema }),
  asyncHandler(async (req, res) => {
    const updates = {};
    if (req.body.name !== undefined) updates.name = req.body.name;
    if (req.body.phone !== undefined) updates.phone = req.body.phone;

    const user = await User.findByIdAndUpdate(req.user.id, updates, { new: true }).select(
      '-passwordHash -refreshTokenHash'
    );
    return sendSuccess(res, {
      message: 'Profile updated',
      data: { user },
    });
  })
);

module.exports = router;

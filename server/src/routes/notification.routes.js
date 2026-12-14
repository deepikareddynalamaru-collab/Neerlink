const express = require('express');
const { Notification } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 20, 100);
    const filter = { user: req.user.id };

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Notification.countDocuments(filter),
      Notification.countDocuments({ user: req.user.id, isRead: false }),
    ]);

    return sendSuccess(res, {
      message: 'Notifications retrieved',
      data: {
        items: notifications,
        unreadCount,
      },
      meta: buildPaginationMeta(total, page, limit),
    });
  })
);

router.patch(
  '/read-all',
  asyncHandler(async (req, res) => {
    await Notification.updateMany({ user: req.user.id, isRead: false }, { isRead: true });
    return sendSuccess(res, { message: 'All notifications marked as read' });
  })
);

router.patch(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const notification = await Notification.findById(req.params.id);
    if (!notification) {
      throw new ApiError(404, 'Notification not found');
    }
    if (notification.user.toString() !== req.user.id) {
      throw new ApiError(403, 'Access denied');
    }

    notification.isRead = true;
    await notification.save();

    return sendSuccess(res, {
      message: 'Notification marked as read',
      data: notification,
    });
  })
);

module.exports = router;

const express = require('express');
const { z } = require('zod');
const { Review, Order, SupplierProfile } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

const createReviewSchema = z.object({
  orderId: z.string().min(1),
  serviceRating: z.coerce.number().int().min(1).max(5),
  timeRating: z.coerce.number().int().min(1).max(5),
  qualityRating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional().default(''),
});

router.post(
  '/',
  authenticate,
  authorize('CITIZEN'),
  validate({ body: createReviewSchema }),
  asyncHandler(async (req, res) => {
    const { orderId, serviceRating, timeRating, qualityRating, comment } = req.body;

    const order = await Order.findById(orderId);
    if (!order) {
      throw new ApiError(404, 'Order not found');
    }
    if (order.citizen.toString() !== req.user.id) {
      throw new ApiError(403, 'You can only rate your own orders');
    }
    if (order.status !== 'COMPLETED') {
      throw new ApiError(400, 'You can only review completed orders');
    }

    const existing = await Review.findOne({ order: order._id });
    if (existing) {
      throw new ApiError(409, 'You have already rated this order');
    }

    const review = await Review.create({
      order: order._id,
      citizen: req.user.id,
      supplier: order.supplier,
      serviceRating,
      timeRating,
      qualityRating,
      comment,
    });

    const stats = await Review.aggregate([
      { $match: { supplier: order.supplier } },
      {
        $group: {
          _id: '$supplier',
          totalReviews: { $sum: 1 },
          avgService: { $avg: '$serviceRating' },
          avgTime: { $avg: '$timeRating' },
          avgQuality: { $avg: '$qualityRating' },
        },
      },
    ]);

    if (stats.length > 0) {
      const s = stats[0];
      const overall = (s.avgService + s.avgTime + s.avgQuality) / 3;
      await SupplierProfile.findByIdAndUpdate(order.supplier, {
        totalReviews: s.totalReviews,
        avgServiceRating: Number(s.avgService.toFixed(2)),
        avgTimeRating: Number(s.avgTime.toFixed(2)),
        avgQualityRating: Number(s.avgQuality.toFixed(2)),
        avgRating: Number(overall.toFixed(2)),
      });
    }

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Review submitted successfully',
      data: review,
    });
  })
);

module.exports = router;

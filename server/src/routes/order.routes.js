const express = require('express');
const { z } = require('zod');
const {
  Order,
  TankerListing,
  SupplierProfile,
  Zone,
  Review,
  Complaint,
} = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { evaluatePriceAgainstCap } = require('../utils/priceUtils');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { notifyUser } = require('../utils/notifications');

const router = express.Router();

const createOrderSchema = z.object({
  listingId: z.string().min(1),
  zoneId: z.string().min(1),
  address: z.string().trim().min(5, 'Delivery address is required').max(300),
  coordinates: z.tuple([z.coerce.number(), z.coerce.number()]).optional(), // [lng, lat]
  slotDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Slot date must be YYYY-MM-DD')
    .refine((d) => !Number.isNaN(Date.parse(d)), 'Slot date is invalid')
    .refine((d) => d >= todayInIndia(), 'Slot date cannot be in the past'),
  slotTime: z.string().trim().min(2),
  notes: z.string().trim().max(400).optional().default(''),
});

const updateStatusSchema = z.object({
  status: z.enum(['ACCEPTED', 'REJECTED', 'ON_THE_WAY', 'DELIVERED', 'COMPLETED']),
  note: z.string().trim().max(300).optional().default(''),
});

const SUPPLIER_TRANSITIONS = {
  REQUESTED: ['ACCEPTED', 'REJECTED'],
  ACCEPTED: ['ON_THE_WAY'],
  ON_THE_WAY: ['DELIVERED'],
  // DELIVERED -> COMPLETED is the customer's confirmation, so suppliers can't do it.
};

/**
 * Moves an order to a new status only if it is still in the status we checked,
 * so two requests at once (or a request racing the expiry job) can't both succeed.
 */
async function transitionOrder(orderId, fromStatus, nextStatus, historyEntry, extraSet = {}) {
  return Order.findOneAndUpdate(
    { _id: orderId, status: fromStatus },
    {
      $set: { status: nextStatus, ...extraSet },
      $push: { statusHistory: { status: nextStatus, timestamp: new Date(), ...historyEntry } },
    },
    { new: true }
  );
}

function todayInIndia() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

router.post(
  '/',
  authenticate,
  authorize('CITIZEN'),
  validate({ body: createOrderSchema }),
  asyncHandler(async (req, res) => {
    const { listingId, zoneId, address, coordinates, slotDate, slotTime, notes } = req.body;

    const listing = await TankerListing.findById(listingId);
    if (!listing || !listing.isAvailable) {
      throw new ApiError(404, 'Selected tanker listing is not available');
    }

    const supplier = await SupplierProfile.findById(listing.supplier);
    if (!supplier || supplier.status !== 'VERIFIED') {
      throw new ApiError(400, 'Orders can only be placed with verified suppliers');
    }

    const zone = await Zone.findById(zoneId);
    if (!zone || !zone.isActive) {
      throw new ApiError(404, 'Selected zone is invalid');
    }

    const servesZone = supplier.zones.some((zId) => zId.toString() === zone._id.toString());
    if (!servesZone) {
      throw new ApiError(400, 'This supplier does not service the selected zone');
    }

    const priceEval = evaluatePriceAgainstCap(listing.price, listing.capacityLitres, zone);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    const locationCoords = coordinates || zone.center.coordinates;

    const order = await Order.create({
      citizen: req.user.id,
      supplier: supplier._id,
      listing: listing._id,
      zone: zone._id,
      capacityLitres: listing.capacityLitres,
      lockedPrice: listing.price, // Price locked at booking time
      zoneCapAtBooking: priceEval.maxPrice,
      priceBadgeAtBooking: priceEval.badge,
      address,
      location: { type: 'Point', coordinates: locationCoords },
      slotDate,
      slotTime,
      notes,
      status: 'REQUESTED',
      statusHistory: [
        {
          status: 'REQUESTED',
          note: 'Booking created by citizen. Awaiting supplier acceptance (30 min window).',
          updatedBy: req.user.id,
          timestamp: new Date(),
        },
      ],
      expiresAt,
    });

    await notifyUser({
      userId: supplier.user,
      type: 'ORDER_UPDATE',
      message: `New ${listing.capacityLitres.toLocaleString()}L tanker order (${order.orderCode}) in ${zone.name} for ₹${listing.price}. Accept within 30 minutes.`,
      meta: { orderId: order._id, orderCode: order.orderCode },
      sendEmailAlert: true,
    });

    const populated = await Order.findById(order._id)
      .populate('supplier', 'businessName phone vehicleNumber avgRating')
      .populate('zone', 'name ward');

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Booking created and price locked',
      data: populated,
    });
  })
);

router.get(
  '/mine',
  authenticate,
  asyncHandler(async (req, res) => {
    const { status, zone } = req.query;
    const filter = {};

    if (req.user.role === 'CITIZEN') {
      filter.citizen = req.user.id;
    } else if (req.user.role === 'SUPPLIER') {
      const supplier = await SupplierProfile.findOne({ user: req.user.id });
      if (!supplier) {
        return sendSuccess(res, {
          message: 'No supplier profile found',
          data: [],
          meta: buildPaginationMeta(0, 1, 20),
        });
      }
      filter.supplier = supplier._id;
    } else if (!['OFFICIAL', 'ADMIN'].includes(req.user.role)) {
      throw new ApiError(403, 'Access denied');
    }

    if (status && status !== 'ALL') {
      filter.status = status;
    }
    if (zone) {
      filter.zone = zone;
    }

    const { page, limit, skip } = parsePagination(req.query, 20, 100);
    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate('citizen', 'name email phone')
        .populate('supplier', 'businessName phone vehicleNumber avgRating')
        .populate('zone', 'name ward')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Order.countDocuments(filter),
    ]);

    const orderIds = orders.map((o) => o._id);
    const [reviews, complaints] = await Promise.all([
      Review.find({ order: { $in: orderIds } }).select('order serviceRating timeRating qualityRating comment'),
      Complaint.find({ order: { $in: orderIds } }).select('order status category'),
    ]);

    const reviewMap = new Map(reviews.map((r) => [r.order.toString(), r]));
    const complaintMap = new Map(complaints.map((c) => [c.order.toString(), c]));

    const enrichedOrders = orders.map((o) => {
      const obj = o.toObject();
      obj.review = reviewMap.get(o._id.toString()) || null;
      obj.complaint = complaintMap.get(o._id.toString()) || null;
      return obj;
    });

    return sendSuccess(res, {
      message: 'Orders retrieved',
      data: enrichedOrders,
      meta: buildPaginationMeta(total, page, limit),
    });
  })
);

router.get(
  '/export/csv',
  authenticate,
  authorize('OFFICIAL', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const orders = await Order.find({})
      .populate('citizen', 'name email')
      .populate('supplier', 'businessName vehicleNumber')
      .populate('zone', 'name ward')
      .sort({ createdAt: -1 })
      .limit(1000);

    const headers = [
      'OrderCode',
      'Date',
      'Zone',
      'Citizen',
      'Supplier',
      'CapacityLitres',
      'LockedPriceINR',
      'CapAtBookingINR',
      'PriceBadge',
      'Status',
      'PaymentStatus',
    ];
    const escapeCsv = require('../utils/csv').escapeCsvCell;

    const rows = orders.map((o) =>
      [
        o.orderCode,
        new Date(o.createdAt).toISOString(),
        o.zone?.name || '',
        o.citizen?.name || '',
        o.supplier?.businessName || '',
        o.capacityLitres,
        o.lockedPrice,
        o.zoneCapAtBooking ?? '',
        o.priceBadgeAtBooking,
        o.status,
        o.paymentStatus,
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csv = [headers.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="neerlink-orders.csv"');
    return res.status(200).send(csv);
  })
);

router.get(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id)
      .populate('citizen', 'name email phone')
      .populate('supplier', 'businessName phone vehicleNumber avgRating user')
      .populate('zone', 'name ward priceCaps');

    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    const isCitizenOwner = order.citizen?._id?.toString() === req.user.id;
    const isSupplierOwner = order.supplier?.user?.toString() === req.user.id;
    const isRegulator = ['OFFICIAL', 'ADMIN'].includes(req.user.role);

    if (!isCitizenOwner && !isSupplierOwner && !isRegulator) {
      throw new ApiError(403, 'Access denied to this order');
    }

    const [review, complaint] = await Promise.all([
      Review.findOne({ order: order._id }),
      Complaint.findOne({ order: order._id }),
    ]);

    return sendSuccess(res, {
      message: 'Order retrieved',
      data: {
        ...order.toObject(),
        review,
        complaint,
      },
    });
  })
);

router.patch(
  '/:id/status',
  authenticate,
  authorize('SUPPLIER', 'CITIZEN'),
  validate({ body: updateStatusSchema }),
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id).populate('supplier', 'user businessName');
    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    const nextStatus = req.body.status;
    const note = req.body.note || '';

    if (req.user.role === 'CITIZEN') {
      if (order.citizen.toString() !== req.user.id) {
        throw new ApiError(403, 'You can only confirm your own orders');
      }
      if (!(order.status === 'DELIVERED' && nextStatus === 'COMPLETED')) {
        throw new ApiError(403, 'Citizens can only confirm DELIVERED orders as COMPLETED');
      }
    } else if (req.user.role === 'SUPPLIER') {
      const supplier = await SupplierProfile.findOne({ user: req.user.id });
      if (!supplier || order.supplier._id.toString() !== supplier._id.toString()) {
        throw new ApiError(403, 'You can only update status for your own orders');
      }

      if (order.status === 'REQUESTED' && new Date() > new Date(order.expiresAt)) {
        await transitionOrder(order._id, 'REQUESTED', 'EXPIRED', {
          note: 'Order expired before supplier response',
        });
        throw new ApiError(400, 'Order has expired after the 30-minute acceptance window');
      }

      const allowedNext = SUPPLIER_TRANSITIONS[order.status] || [];
      if (!allowedNext.includes(nextStatus)) {
        throw new ApiError(
          400,
          `Invalid status transition from ${order.status} to ${nextStatus}`
        );
      }
    }

    const updated = await transitionOrder(order._id, order.status, nextStatus, {
      note: note || `Status updated to ${nextStatus}`,
      updatedBy: req.user.id,
    });
    if (!updated) {
      throw new ApiError(409, 'This order was changed by someone else. Refresh and try again.');
    }

    const notifyTarget =
      req.user.role === 'SUPPLIER' ? order.citizen : order.supplier?.user;
    if (notifyTarget) {
      await notifyUser({
        userId: notifyTarget,
        type: 'ORDER_UPDATE',
        message: `Order ${order.orderCode} status updated to ${nextStatus}.`,
        meta: { orderId: order._id, orderCode: order.orderCode, status: nextStatus },
      });
    }

    return sendSuccess(res, {
      message: `Order status updated to ${nextStatus}`,
      data: updated,
    });
  })
);

router.patch(
  '/:id/cancel',
  authenticate,
  authorize('CITIZEN'),
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id).populate('supplier', 'user businessName');
    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    if (order.citizen.toString() !== req.user.id) {
      throw new ApiError(403, 'You can only cancel your own orders');
    }

    if (!['REQUESTED', 'ACCEPTED'].includes(order.status)) {
      throw new ApiError(400, `Cannot cancel an order in ${order.status} status`);
    }

    const cancelled = await transitionOrder(order._id, order.status, 'CANCELLED', {
      note: typeof req.body?.note === 'string' ? req.body.note.slice(0, 300) : 'Cancelled by citizen',
      updatedBy: req.user.id,
    });
    if (!cancelled) {
      throw new ApiError(409, 'This order was changed by someone else. Refresh and try again.');
    }

    if (order.supplier?.user) {
      await notifyUser({
        userId: order.supplier.user,
        type: 'ORDER_UPDATE',
        message: `Order ${order.orderCode} was cancelled by the citizen.`,
        meta: { orderId: order._id, orderCode: order.orderCode, status: 'CANCELLED' },
      });
    }

    return sendSuccess(res, {
      message: 'Order cancelled',
      data: cancelled,
    });
  })
);

router.patch(
  '/:id/pay',
  authenticate,
  authorize('CITIZEN', 'SUPPLIER'),
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id).populate('supplier', 'user');
    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    const isCitizenOwner = req.user.role === 'CITIZEN' && order.citizen.toString() === req.user.id;
    const isSupplierOwner =
      req.user.role === 'SUPPLIER' && order.supplier?.user?.toString() === req.user.id;

    if (!isCitizenOwner && !isSupplierOwner) {
      throw new ApiError(403, 'Access denied');
    }

    if (!['DELIVERED', 'COMPLETED'].includes(order.status)) {
      throw new ApiError(400, 'Payment on delivery can be marked once the tanker is delivered');
    }

    let result;
    if (isCitizenOwner && order.status === 'DELIVERED') {
      // The customer paying confirms delivery, so this also completes the order.
      result = await transitionOrder(
        order._id,
        'DELIVERED',
        'COMPLETED',
        { note: 'Pay-on-delivery marked as paid and order completed', updatedBy: req.user.id },
        { paymentStatus: 'PAID' }
      );
      if (!result) {
        throw new ApiError(409, 'This order was changed by someone else. Refresh and try again.');
      }
    } else {
      // A supplier can record the cash they received, but only the customer completes the order.
      result = await Order.findOneAndUpdate(
        { _id: order._id, status: { $in: ['DELIVERED', 'COMPLETED'] } },
        { $set: { paymentStatus: 'PAID' } },
        { new: true }
      );
      if (!result) {
        throw new ApiError(409, 'This order was changed by someone else. Refresh and try again.');
      }
    }

    return sendSuccess(res, {
      message: 'Payment recorded (Pay on Delivery)',
      data: result,
    });
  })
);

module.exports = router;

const express = require('express');
const { z } = require('zod');
const { Complaint, Order, SupplierProfile, User } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { notifyUser } = require('../utils/notifications');
const { recordAudit } = require('../utils/audit');

const router = express.Router();

const createComplaintSchema = z.object({
  orderId: z.string().min(1),
  category: z.enum(['OVERCHARGED', 'LATE', 'QUALITY', 'NO_SHOW']),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(1000),
});

const patchComplaintSchema = z.object({
  status: z.enum(['OPEN', 'IN_REVIEW', 'RESOLVED', 'REJECTED']).optional(),
  comment: z.string().trim().min(1).max(600).optional(),
  resolutionNote: z.string().trim().max(500).optional(),
});

router.post(
  '/',
  authenticate,
  authorize('CITIZEN'),
  validate({ body: createComplaintSchema }),
  asyncHandler(async (req, res) => {
    const { orderId, category, description } = req.body;

    const order = await Order.findById(orderId).populate('supplier', 'user businessName');
    if (!order) {
      throw new ApiError(404, 'Order not found');
    }
    if (order.citizen.toString() !== req.user.id) {
      throw new ApiError(403, 'You can only file complaints for your own orders');
    }
    if (order.status !== 'COMPLETED') {
      throw new ApiError(400, 'Complaints can only be filed after an order is completed');
    }

    const existing = await Complaint.findOne({ order: order._id });
    if (existing) {
      throw new ApiError(409, 'A complaint has already been filed for this order');
    }

    const complaint = await Complaint.create({
      order: order._id,
      citizen: req.user.id,
      supplier: order.supplier._id,
      zone: order.zone,
      category,
      description,
      status: 'OPEN',
    });

    if (order.supplier?.user) {
      await notifyUser({
        userId: order.supplier.user,
        type: 'COMPLAINT_UPDATE',
        message: `A ${category} complaint was filed on order ${order.orderCode}. Please respond from your dashboard.`,
        meta: { complaintId: complaint._id, orderId: order._id },
      });
    }

    const officials = await User.find({ role: { $in: ['OFFICIAL', 'ADMIN'] }, isActive: true }).select('_id');
    await Promise.all(
      officials.map((o) =>
        notifyUser({
          userId: o._id,
          type: 'COMPLAINT_UPDATE',
          message: `New ${category} complaint filed against "${order.supplier.businessName}" (Order ${order.orderCode}).`,
          meta: { complaintId: complaint._id },
        })
      )
    );

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Complaint filed successfully',
      data: complaint,
    });
  })
);

router.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const filter = {};
    const { status, category, zone } = req.query;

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

    if (status && status !== 'ALL') filter.status = status;
    if (category && category !== 'ALL') filter.category = category;
    if (zone) filter.zone = zone;

    const { page, limit, skip } = parsePagination(req.query, 20, 100);
    const [complaints, total] = await Promise.all([
      Complaint.find(filter)
        .populate('order', 'orderCode lockedPrice capacityLitres slotDate')
        .populate('citizen', 'name email')
        .populate('supplier', 'businessName vehicleNumber status violationCount')
        .populate('zone', 'name ward')
        .populate('resolvedBy', 'name role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Complaint.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Complaints retrieved',
      data: complaints,
      meta: buildPaginationMeta(total, page, limit),
    });
  })
);

router.get(
  '/export/csv',
  authenticate,
  authorize('OFFICIAL', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const complaints = await Complaint.find({})
      .populate('order', 'orderCode lockedPrice')
      .populate('citizen', 'name email')
      .populate('supplier', 'businessName')
      .populate('zone', 'name')
      .sort({ createdAt: -1 })
      .limit(1000);

    const headers = [
      'ComplaintID',
      'OrderCode',
      'CreatedAt',
      'Zone',
      'Citizen',
      'Supplier',
      'Category',
      'Status',
      'Description',
      'ResolutionNote',
    ];
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = complaints.map((c) =>
      [
        c._id,
        c.order?.orderCode || '',
        new Date(c.createdAt).toISOString(),
        c.zone?.name || '',
        c.citizen?.name || '',
        c.supplier?.businessName || '',
        c.category,
        c.status,
        c.description,
        c.resolutionNote,
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csv = [headers.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="neerlink-complaints.csv"');
    return res.status(200).send(csv);
  })
);

router.patch(
  '/:id',
  authenticate,
  authorize('SUPPLIER', 'OFFICIAL', 'ADMIN'),
  validate({ body: patchComplaintSchema }),
  asyncHandler(async (req, res) => {
    const complaint = await Complaint.findById(req.params.id).populate('supplier', 'user businessName');
    if (!complaint) {
      throw new ApiError(404, 'Complaint not found');
    }

    const { status, comment, resolutionNote } = req.body;

    if (req.user.role === 'SUPPLIER') {
      if (complaint.supplier?.user?.toString() !== req.user.id) {
        throw new ApiError(403, 'You can only respond to complaints against your business');
      }
      if (status) {
        throw new ApiError(403, 'Suppliers can only add response comments, not resolve complaints');
      }
      if (!comment) {
        throw new ApiError(400, 'Comment message is required');
      }
      complaint.comments.push({
        author: req.user.id,
        authorName: req.user.name,
        role: req.user.role,
        message: comment,
      });
      await complaint.save();

      await notifyUser({
        userId: complaint.citizen,
        type: 'COMPLAINT_UPDATE',
        message: `${complaint.supplier.businessName} responded to your complaint.`,
        meta: { complaintId: complaint._id },
      });

      return sendSuccess(res, {
        message: 'Response added to complaint',
        data: complaint,
      });
    }

    // OFFICIAL or ADMIN
    const previousStatus = complaint.status;
    if (status) {
      complaint.status = status;
      if (['RESOLVED', 'REJECTED'].includes(status)) {
        complaint.resolvedBy = req.user.id;
      }
    }
    if (resolutionNote !== undefined) {
      complaint.resolutionNote = resolutionNote;
    }
    if (comment) {
      complaint.comments.push({
        author: req.user.id,
        authorName: req.user.name,
        role: req.user.role,
        message: comment,
      });
    }

    await complaint.save();

    await notifyUser({
      userId: complaint.citizen,
      type: 'COMPLAINT_UPDATE',
      message: `Your ${complaint.category} complaint is now ${complaint.status}.${
        resolutionNote ? ` Note: ${resolutionNote}` : ''
      }`,
      meta: { complaintId: complaint._id, status: complaint.status },
      sendEmailAlert: true,
    });

    if (complaint.supplier?.user) {
      await notifyUser({
        userId: complaint.supplier.user,
        type: 'COMPLAINT_UPDATE',
        message: `Complaint on order is now ${complaint.status} (reviewed by BWSSB official).`,
        meta: { complaintId: complaint._id, status: complaint.status },
      });
    }

    await recordAudit({
      actor: req.user.id,
      action: 'COMPLAINT_UPDATED',
      target: 'Complaint',
      targetId: complaint._id,
      meta: { previousStatus, newStatus: complaint.status, resolutionNote },
    });

    return sendSuccess(res, {
      message: 'Complaint updated',
      data: complaint,
    });
  })
);

module.exports = router;

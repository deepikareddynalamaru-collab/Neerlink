const express = require('express');
const { Order, SupplierProfile, Complaint, Zone, TankerListing } = require('../models');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get(
  '/overview',
  authenticate,
  authorize('SUPPLIER', 'OFFICIAL', 'ADMIN'),
  asyncHandler(async (req, res) => {
    if (req.user.role === 'SUPPLIER') {
      const supplier = await SupplierProfile.findOne({ user: req.user.id });
      if (!supplier) {
        return sendSuccess(res, {
          message: 'No supplier profile yet',
          data: {
            totalOrders: 0,
            completedOrders: 0,
            pendingOrders: 0,
            totalRevenue: 0,
            openComplaints: 0,
            avgRating: 0,
            ordersByDay: [],
          },
        });
      }

      const [orders, openComplaints] = await Promise.all([
        Order.find({ supplier: supplier._id }).sort({ createdAt: 1 }),
        Complaint.countDocuments({ supplier: supplier._id, status: { $in: ['OPEN', 'IN_REVIEW'] } }),
      ]);

      const completedOrders = orders.filter((o) => o.status === 'COMPLETED');
      const pendingOrders = orders.filter((o) =>
        ['REQUESTED', 'ACCEPTED', 'ON_THE_WAY', 'DELIVERED'].includes(o.status)
      );
      const totalRevenue = completedOrders.reduce((acc, o) => acc + o.lockedPrice, 0);

      const dayMap = new Map();
      for (const o of orders) {
        const day = new Date(o.createdAt).toISOString().slice(0, 10);
        if (!dayMap.has(day)) dayMap.set(day, { date: day, orders: 0, revenue: 0 });
        const entry = dayMap.get(day);
        entry.orders += 1;
        if (o.status === 'COMPLETED') entry.revenue += o.lockedPrice;
      }

      return sendSuccess(res, {
        message: 'Supplier analytics retrieved',
        data: {
          scope: 'SUPPLIER',
          totalOrders: orders.length,
          completedOrders: completedOrders.length,
          pendingOrders: pendingOrders.length,
          totalRevenue,
          openComplaints,
          avgRating: supplier.avgRating,
          violationCount: supplier.violationCount,
          ordersByDay: Array.from(dayMap.values()).slice(-14),
        },
      });
    }

    // OFFICIAL or ADMIN full dashboard overview
    const [
      totalOrders,
      completedOrders,
      pendingVerifications,
      verifiedSuppliers,
      suspendedSuppliers,
      flaggedSuppliers,
      openComplaints,
      aboveCapListings,
      ordersPerDayAgg,
      complaintCategoriesAgg,
      topSuppliers,
      worstSuppliers,
    ] = await Promise.all([
      Order.countDocuments({}),
      Order.countDocuments({ status: 'COMPLETED' }),
      SupplierProfile.countDocuments({ status: 'PENDING' }),
      SupplierProfile.countDocuments({ status: 'VERIFIED' }),
      SupplierProfile.countDocuments({ status: 'SUSPENDED' }),
      SupplierProfile.countDocuments({ isFlaggedForReview: true }),
      Complaint.countDocuments({ status: { $in: ['OPEN', 'IN_REVIEW'] } }),
      TankerListing.countDocuments({ isAboveCap: true }),
      Order.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            orders: { $sum: 1 },
            avgPrice: { $avg: '$lockedPrice' },
            overpriced: {
              $sum: { $cond: [{ $ne: ['$priceBadgeAtBooking', 'GREEN'] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 30 },
      ]),
      Complaint.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      SupplierProfile.find({ status: 'VERIFIED', totalReviews: { $gt: 0 } })
        .sort({ avgRating: -1, totalReviews: -1 })
        .limit(5)
        .select('businessName avgRating totalReviews violationCount status'),
      SupplierProfile.find({
        $or: [{ violationCount: { $gt: 0 } }, { isFlaggedForReview: true }, { status: 'SUSPENDED' }],
      })
        .sort({ violationCount: -1, avgRating: 1 })
        .limit(5)
        .select('businessName avgRating totalReviews violationCount status isFlaggedForReview'),
    ]);

    return sendSuccess(res, {
      message: 'Official analytics overview retrieved',
      data: {
        scope: 'FULL',
        kpis: {
          totalOrders,
          completedOrders,
          pendingVerifications,
          verifiedSuppliers,
          suspendedSuppliers,
          flaggedSuppliers,
          openComplaints,
          aboveCapListings,
        },
        ordersPerDay: ordersPerDayAgg.map((d) => ({
          date: d._id,
          orders: d.orders,
          avgPrice: Math.round(d.avgPrice || 0),
          overpriced: d.overpriced,
        })),
        complaintCategories: complaintCategoriesAgg.map((c) => ({
          category: c._id,
          count: c.count,
        })),
        topSuppliers,
        worstSuppliers,
      },
    });
  })
);

router.get(
  '/price-trend',
  authenticate,
  authorize('OFFICIAL', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const agg = await Order.aggregate([
      {
        $lookup: {
          from: 'zones',
          localField: 'zone',
          foreignField: '_id',
          as: 'zoneDoc',
        },
      },
      { $unwind: '$zoneDoc' },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            zoneName: '$zoneDoc.name',
          },
          avgPrice: { $avg: '$lockedPrice' },
          orderCount: { $sum: 1 },
        },
      },
      { $sort: { '_id.date': 1 } },
    ]);

    const zoneSummary = await Order.aggregate([
      {
        $lookup: {
          from: 'zones',
          localField: 'zone',
          foreignField: '_id',
          as: 'zoneDoc',
        },
      },
      { $unwind: '$zoneDoc' },
      {
        $group: {
          _id: '$zoneDoc.name',
          avgPrice: { $avg: '$lockedPrice' },
          minPrice: { $min: '$lockedPrice' },
          maxPrice: { $max: '$lockedPrice' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { orders: -1 } },
    ]);

    return sendSuccess(res, {
      message: 'Price trend data retrieved',
      data: {
        dailyByZone: agg.map((item) => ({
          date: item._id.date,
          zone: item._id.zoneName,
          avgPrice: Math.round(item.avgPrice),
          orderCount: item.orderCount,
        })),
        zoneSummary: zoneSummary.map((zItem) => ({
          zone: zItem._id,
          avgPrice: Math.round(zItem.avgPrice),
          minPrice: zItem.minPrice,
          maxPrice: zItem.maxPrice,
          orders: zItem.orders,
        })),
      },
    });
  })
);

router.get(
  '/heatmap',
  authenticate,
  authorize('OFFICIAL', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const [zones, ordersByZone, suppliers, recentOrders] = await Promise.all([
      Zone.find({ isActive: true }),
      Order.aggregate([
        {
          $group: {
            _id: '$zone',
            orderCount: { $sum: 1 },
            avgPrice: { $avg: '$lockedPrice' },
            overpricedCount: {
              $sum: { $cond: [{ $ne: ['$priceBadgeAtBooking', 'GREEN'] }, 1, 0] },
            },
          },
        },
      ]),
      SupplierProfile.find({})
        .populate('zones', 'name')
        .select('businessName status location avgRating violationCount isFlaggedForReview zones'),
      Order.find({})
        .sort({ createdAt: -1 })
        .limit(80)
        .select('orderCode location lockedPrice priceBadgeAtBooking status capacityLitres'),
    ]);

    const statsByZone = new Map(ordersByZone.map((o) => [o._id?.toString(), o]));

    const zoneHeat = zones.map((zDoc) => {
      const stat = statsByZone.get(zDoc._id.toString()) || {
        orderCount: 0,
        avgPrice: 0,
        overpricedCount: 0,
      };
      return {
        _id: zDoc._id,
        name: zDoc.name,
        ward: zDoc.ward,
        coordinates: zDoc.center.coordinates, // [lng, lat]
        priceCaps: zDoc.priceCaps,
        orderCount: stat.orderCount,
        avgPrice: Math.round(stat.avgPrice || 0),
        overpricedCount: stat.overpricedCount,
      };
    });

    return sendSuccess(res, {
      message: 'Heatmap data retrieved',
      data: {
        zones: zoneHeat,
        suppliers,
        orderPoints: recentOrders,
      },
    });
  })
);

module.exports = router;

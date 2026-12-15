const express = require('express');
const { z } = require('zod');
const {
  SupplierProfile,
  TankerListing,
  QualityReport,
  Review,
  Zone,
  User,
} = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { evaluatePriceAgainstCap, getWorstBadge } = require('../utils/priceUtils');
const validate = require('../middleware/validate');
const { authenticate, optionalAuth, authorize } = require('../middleware/auth');
const { upload, verifyUploadedFiles, resolveUploadedFileUrl } = require('../middleware/upload');
const { notifyUser } = require('../utils/notifications');
const { recordAudit } = require('../utils/audit');
const { evaluateSupplierListings } = require('../services/capEvaluator');
const { escapeRegex } = require('../utils/regex');

const router = express.Router();

/** Strips verification documents and the owner's personal contact details for public viewers. */
function toPublicSupplier(supplier) {
  const obj = supplier.toObject();
  delete obj.documents;
  delete obj.rejectionReason;
  if (obj.user) {
    obj.user = { _id: obj.user._id, name: obj.user.name };
  }
  return obj;
}

const verifySchema = z.object({
  status: z.enum(['VERIFIED', 'REJECTED']),
  rejectionReason: z.string().trim().max(500).optional().default(''),
});

const suspendSchema = z.object({
  suspend: z.boolean(),
  reason: z.string().trim().max(500).optional().default(''),
});

router.get(
  '/me/profile',
  authenticate,
  authorize('SUPPLIER'),
  asyncHandler(async (req, res) => {
    const profile = await SupplierProfile.findOne({ user: req.user.id }).populate('zones');
    if (!profile) {
      return sendSuccess(res, {
        message: 'Supplier profile not created yet',
        data: null,
      });
    }

    const [listings, qualityReports, reviews] = await Promise.all([
      TankerListing.find({ supplier: profile._id }).sort({ capacityLitres: 1 }),
      QualityReport.find({ supplier: profile._id }).sort({ testDate: -1 }),
      Review.find({ supplier: profile._id })
        .populate('citizen', 'name')
        .sort({ createdAt: -1 })
        .limit(10),
    ]);

    return sendSuccess(res, {
      message: 'Supplier profile retrieved',
      data: {
        profile,
        listings,
        qualityReports,
        reviews,
      },
    });
  })
);

router.post(
  '/profile',
  authenticate,
  authorize('SUPPLIER'),
  upload.array('documents', 5),
  verifyUploadedFiles,
  asyncHandler(async (req, res) => {
    let { businessName, vehicleNumber, phone, zones, lat, lng } = req.body;

    if (typeof zones === 'string') {
      try {
        zones = JSON.parse(zones);
      } catch {
        zones = zones
          .split(',')
          .map((zId) => zId.trim())
          .filter(Boolean);
      }
    }

    if (!businessName || !vehicleNumber || !phone || !Array.isArray(zones) || zones.length === 0) {
      throw new ApiError(
        400,
        'businessName, vehicleNumber, phone, and at least one service zone are required'
      );
    }

    const validZones = await Zone.find({ _id: { $in: zones }, isActive: true });
    if (validZones.length === 0) {
      throw new ApiError(400, 'No valid service zones selected');
    }

    const uploadedDocs = [];
    if (Array.isArray(req.files) && req.files.length > 0) {
      for (const file of req.files) {
        const resolved = await resolveUploadedFileUrl(file);
        if (resolved) {
          uploadedDocs.push({
            name: resolved.name,
            url: resolved.url,
            mimeType: resolved.mimeType,
          });
        }
      }
    }

    let profile = await SupplierProfile.findOne({ user: req.user.id });
    const coordinates =
      lat !== undefined && lng !== undefined && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lng))
        ? [Number(lng), Number(lat)]
        : validZones[0].center.coordinates;

    const isNew = !profile;
    if (!profile) {
      profile = await SupplierProfile.create({
        user: req.user.id,
        businessName: businessName.trim(),
        vehicleNumber: vehicleNumber.trim().toUpperCase(),
        phone: phone.trim(),
        zones: validZones.map((zDoc) => zDoc._id),
        documents: uploadedDocs,
        status: 'PENDING',
        location: { type: 'Point', coordinates },
      });
    } else {
      profile.businessName = businessName.trim();
      profile.vehicleNumber = vehicleNumber.trim().toUpperCase();
      profile.phone = phone.trim();
      profile.zones = validZones.map((zDoc) => zDoc._id);
      profile.location = { type: 'Point', coordinates };
      if (uploadedDocs.length > 0) {
        profile.documents.push(...uploadedDocs);
      }
      if (profile.status === 'REJECTED') {
        profile.status = 'PENDING';
        profile.rejectionReason = '';
      }
      await profile.save();
      await evaluateSupplierListings(profile._id);
    }

    if (isNew || profile.status === 'PENDING') {
      const officials = await User.find({ role: { $in: ['OFFICIAL', 'ADMIN'] }, isActive: true }).select('_id');
      await Promise.all(
        officials.map((official) =>
          notifyUser({
            userId: official._id,
            type: 'VERIFICATION',
            message: `Supplier "${profile.businessName}" submitted onboarding documents for verification.`,
            meta: { supplierId: profile._id },
          })
        )
      );
    }

    const populated = await SupplierProfile.findById(profile._id).populate('zones', 'name ward priceCaps');

    return sendSuccess(res, {
      statusCode: isNew ? 201 : 200,
      message: isNew ? 'Supplier profile submitted for verification' : 'Supplier profile updated',
      data: populated,
    });
  })
);

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const isRegulator = req.user && ['OFFICIAL', 'ADMIN'].includes(req.user.role);
    const {
      zone,
      capacity,
      maxPrice,
      minRating,
      maxEta,
      hasQualityReport,
      sort = 'rating_desc',
      status,
      flagged,
      search,
    } = req.query;

    const filter = {};
    if (isRegulator && status) {
      if (status !== 'ALL') {
        filter.status = status;
      }
    } else {
      // Citizens and public search ONLY see VERIFIED suppliers
      filter.status = 'VERIFIED';
    }

    if (isRegulator && flagged === 'true') {
      filter.isFlaggedForReview = true;
    }

    let selectedZoneDoc = null;
    if (zone) {
      if (/^[0-9a-fA-F]{24}$/.test(zone)) {
        selectedZoneDoc = await Zone.findById(zone);
      } else {
        selectedZoneDoc = await Zone.findOne({
          name: new RegExp(`^${escapeRegex(String(zone).slice(0, 100))}$`, 'i'),
        });
      }
      if (!selectedZoneDoc) {
        return sendSuccess(res, {
          message: 'No matching zone found',
          data: [],
          meta: buildPaginationMeta(0, 1, 20),
        });
      }
      filter.zones = selectedZoneDoc._id;
    }

    if (minRating !== undefined && minRating !== '') {
      filter.avgRating = { $gte: Number(minRating) };
    }

    if (search) {
      filter.businessName = { $regex: escapeRegex(String(search).slice(0, 100)), $options: 'i' };
    }

    const suppliers = await SupplierProfile.find(filter)
      .populate('zones', 'name ward center priceCaps')
      .populate('user', 'name email phone');

    const supplierIds = suppliers.map((s) => s._id);

    const listingFilter = {
      supplier: { $in: supplierIds },
    };
    if (!isRegulator) {
      listingFilter.isAvailable = true;
    }
    if (capacity) {
      listingFilter.capacityLitres = Number(capacity);
    }
    if (maxPrice) {
      listingFilter.price = { $lte: Number(maxPrice) };
    }
    if (maxEta) {
      listingFilter.etaMinutes = { $lte: Number(maxEta) };
    }

    const [allListings, allQualityReports] = await Promise.all([
      TankerListing.find(listingFilter).sort({ price: 1 }),
      QualityReport.find({ supplier: { $in: supplierIds } }).sort({ testDate: -1 }),
    ]);

    const listingsBySupplier = new Map();
    for (const l of allListings) {
      const key = l.supplier.toString();
      if (!listingsBySupplier.has(key)) listingsBySupplier.set(key, []);
      listingsBySupplier.get(key).push(l);
    }

    const reportsBySupplier = new Map();
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    for (const r of allQualityReports) {
      const key = r.supplier.toString();
      if (!reportsBySupplier.has(key)) {
        const isExpired = r.isExpired || new Date(r.testDate) < thirtyDaysAgo;
        reportsBySupplier.set(key, {
          _id: r._id,
          sourceType: r.sourceType,
          testDate: r.testDate,
          fileUrl: r.fileUrl,
          isExpired,
        });
      }
    }

    const hasListingFilters = Boolean(capacity || maxPrice || maxEta);

    let enriched = suppliers
      .map((supplier) => {
        const sid = supplier._id.toString();
        const rawListings = listingsBySupplier.get(sid) || [];
        if (hasListingFilters && rawListings.length === 0) {
          return null;
        }
        // In citizen search, skip suppliers without any available listings unless regulator
        if (!isRegulator && rawListings.length === 0) {
          return null;
        }

        const latestQualityReport = reportsBySupplier.get(sid) || null;
        if (hasQualityReport === 'true' && (!latestQualityReport || latestQualityReport.isExpired)) {
          return null;
        }

        const enrichedListings = rawListings.map((l) => {
          let priceBadge = l.worstPriceBadge;
          let maxPriceCap = null;
          let overCapPercent = 0;

          if (selectedZoneDoc) {
            const evalRes = evaluatePriceAgainstCap(l.price, l.capacityLitres, selectedZoneDoc);
            priceBadge = evalRes.badge;
            maxPriceCap = evalRes.maxPrice;
            overCapPercent = evalRes.overCapPercent;
          } else if (supplier.zones && supplier.zones.length > 0) {
            const evals = supplier.zones.map((zDoc) =>
              evaluatePriceAgainstCap(l.price, l.capacityLitres, zDoc)
            );
            priceBadge = getWorstBadge(evals.map((e) => e.badge));
            maxPriceCap = evals.find((e) => e.maxPrice !== null)?.maxPrice ?? null;
            overCapPercent = Math.max(...evals.map((e) => e.overCapPercent || 0));
          }

          return {
            _id: l._id,
            capacityLitres: l.capacityLitres,
            price: l.price,
            isAvailable: l.isAvailable,
            etaMinutes: l.etaMinutes,
            description: l.description,
            isAboveCap: priceBadge !== 'GREEN',
            priceBadge,
            maxPriceCap,
            overCapPercent,
          };
        });

        const minListingPrice = enrichedListings.length
          ? Math.min(...enrichedListings.map((l) => l.price))
          : Number.MAX_SAFE_INTEGER;
        const minEta = enrichedListings.length
          ? Math.min(...enrichedListings.map((l) => l.etaMinutes))
          : Number.MAX_SAFE_INTEGER;

        return {
          _id: supplier._id,
          businessName: supplier.businessName,
          vehicleNumber: supplier.vehicleNumber,
          phone: supplier.phone,
          status: supplier.status,
          rejectionReason: supplier.rejectionReason,
          suspensionReason: supplier.suspensionReason,
          violationCount: supplier.violationCount,
          isFlaggedForReview: supplier.isFlaggedForReview,
          avgRating: supplier.avgRating,
          avgServiceRating: supplier.avgServiceRating,
          avgTimeRating: supplier.avgTimeRating,
          avgQualityRating: supplier.avgQualityRating,
          totalReviews: supplier.totalReviews,
          location: supplier.location,
          // Verification documents and the owner's personal email/phone are for regulators only.
          documents: isRegulator ? supplier.documents : undefined,
          zones: supplier.zones,
          user: isRegulator ? supplier.user : { _id: supplier.user?._id, name: supplier.user?.name },
          listings: enrichedListings,
          latestQualityReport,
          minListingPrice,
          minEta,
          createdAt: supplier.createdAt,
        };
      })
      .filter(Boolean);

    enriched.sort((a, b) => {
      if (sort === 'price_asc') return a.minListingPrice - b.minListingPrice;
      if (sort === 'price_desc') return b.minListingPrice - a.minListingPrice;
      if (sort === 'eta_asc') return a.minEta - b.minEta;
      if (sort === 'rating_desc') return b.avgRating - a.avgRating;
      return b.avgRating - a.avgRating;
    });

    const { page, limit, skip } = parsePagination(req.query, 20, 100);
    const total = enriched.length;
    const paginated = enriched.slice(skip, skip + limit);

    return sendSuccess(res, {
      message: 'Suppliers retrieved',
      data: paginated,
      meta: buildPaginationMeta(total, page, limit),
    });
  })
);

router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const supplier = await SupplierProfile.findById(req.params.id)
      .populate('zones', 'name ward center priceCaps')
      .populate('user', 'name email phone');

    if (!supplier) {
      throw new ApiError(404, 'Supplier not found');
    }

    const isRegulator = req.user && ['OFFICIAL', 'ADMIN'].includes(req.user.role);
    const isOwner = req.user && supplier.user?._id?.toString() === req.user.id;

    if (supplier.status !== 'VERIFIED' && !isRegulator && !isOwner) {
      throw new ApiError(404, 'Supplier is not currently verified');
    }

    const [listings, qualityReports, reviews] = await Promise.all([
      TankerListing.find({ supplier: supplier._id, ...(isRegulator || isOwner ? {} : { isAvailable: true }) }).sort({
        capacityLitres: 1,
      }),
      QualityReport.find({ supplier: supplier._id }).sort({ testDate: -1 }),
      Review.find({ supplier: supplier._id })
        .populate('citizen', 'name')
        .sort({ createdAt: -1 })
        .limit(20),
    ]);

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const formattedReports = qualityReports.map((r) => ({
      ...r.toObject(),
      isExpired: r.isExpired || new Date(r.testDate) < thirtyDaysAgo,
    }));

    const formattedListings = listings.map((l) => {
      const zoneBadges = (supplier.zones || []).map((zDoc) => ({
        zoneId: zDoc._id,
        zoneName: zDoc.name,
        ...evaluatePriceAgainstCap(l.price, l.capacityLitres, zDoc),
      }));
      return {
        ...l.toObject(),
        priceBadge: getWorstBadge(zoneBadges.map((zb) => zb.badge)),
        zoneEvaluations: zoneBadges,
      };
    });

    return sendSuccess(res, {
      message: 'Supplier details retrieved',
      data: {
        supplier: isRegulator || isOwner ? supplier : toPublicSupplier(supplier),
        listings: formattedListings,
        qualityReports: formattedReports,
        reviews,
      },
    });
  })
);

router.patch(
  '/:id/verify',
  authenticate,
  authorize('OFFICIAL', 'ADMIN'),
  validate({ body: verifySchema }),
  asyncHandler(async (req, res) => {
    const supplier = await SupplierProfile.findById(req.params.id);
    if (!supplier) {
      throw new ApiError(404, 'Supplier not found');
    }

    const { status, rejectionReason } = req.body;
    if (status === 'REJECTED' && !rejectionReason) {
      throw new ApiError(400, 'Please provide a rejection reason');
    }

    const previousStatus = supplier.status;
    supplier.status = status;
    supplier.rejectionReason = status === 'REJECTED' ? rejectionReason : '';
    if (status === 'VERIFIED') {
      supplier.suspensionReason = '';
    }
    await supplier.save();

    await notifyUser({
      userId: supplier.user,
      type: 'VERIFICATION',
      message:
        status === 'VERIFIED'
          ? `Congratulations! "${supplier.businessName}" is now VERIFIED and visible to Bangalore citizens.`
          : `Your verification for "${supplier.businessName}" was rejected: ${rejectionReason}`,
      meta: { supplierId: supplier._id, status },
      sendEmailAlert: true,
    });

    await recordAudit({
      actor: req.user.id,
      action: status === 'VERIFIED' ? 'SUPPLIER_VERIFIED' : 'SUPPLIER_REJECTED',
      target: 'SupplierProfile',
      targetId: supplier._id,
      meta: { businessName: supplier.businessName, previousStatus, newStatus: status, rejectionReason },
    });

    return sendSuccess(res, {
      message: `Supplier ${status.toLowerCase()}`,
      data: supplier,
    });
  })
);

router.patch(
  '/:id/suspend',
  authenticate,
  authorize('OFFICIAL', 'ADMIN'),
  validate({ body: suspendSchema }),
  asyncHandler(async (req, res) => {
    const supplier = await SupplierProfile.findById(req.params.id);
    if (!supplier) {
      throw new ApiError(404, 'Supplier not found');
    }

    const { suspend, reason } = req.body;
    if (suspend && !reason) {
      throw new ApiError(400, 'Please provide a suspension reason');
    }

    const previousStatus = supplier.status;
    if (suspend) {
      supplier.status = 'SUSPENDED';
      supplier.suspensionReason = reason;
    } else {
      supplier.status = 'VERIFIED';
      supplier.suspensionReason = '';
      supplier.isFlaggedForReview = false;
    }
    await supplier.save();

    await notifyUser({
      userId: supplier.user,
      type: 'VERIFICATION',
      message: suspend
        ? `Your supplier account "${supplier.businessName}" has been SUSPENDED: ${reason}`
        : `Your supplier account "${supplier.businessName}" has been REINSTATED and is now VERIFIED.`,
      meta: { supplierId: supplier._id, status: supplier.status },
      sendEmailAlert: true,
    });

    await recordAudit({
      actor: req.user.id,
      action: suspend ? 'SUPPLIER_SUSPENDED' : 'SUPPLIER_REINSTATED',
      target: 'SupplierProfile',
      targetId: supplier._id,
      meta: { businessName: supplier.businessName, previousStatus, newStatus: supplier.status, reason },
    });

    return sendSuccess(res, {
      message: suspend ? 'Supplier suspended' : 'Supplier reinstated',
      data: supplier,
    });
  })
);

module.exports = router;

const express = require('express');
const { z } = require('zod');
const { Zone } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { reevaluateZoneListings } = require('../services/capEvaluator');
const { recordAudit } = require('../utils/audit');

const router = express.Router();

const priceCapItemSchema = z.object({
  capacityLitres: z.coerce.number().int().min(1000),
  maxPrice: z.coerce.number().min(100),
});

const createZoneSchema = z.object({
  name: z.string().trim().min(2).max(100),
  ward: z.string().trim().min(1).max(100),
  coordinates: z.tuple([z.coerce.number(), z.coerce.number()]), // [lng, lat]
  radiusKm: z.coerce.number().min(0.5).max(30).optional().default(4.5),
  priceCaps: z.array(priceCapItemSchema).optional().default([]),
});

const updateZoneSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  ward: z.string().trim().min(1).max(100).optional(),
  coordinates: z.tuple([z.coerce.number(), z.coerce.number()]).optional(),
  radiusKm: z.coerce.number().min(0.5).max(30).optional(),
  isActive: z.boolean().optional(),
});

const updatePriceCapsSchema = z.object({
  priceCaps: z.array(priceCapItemSchema).min(1, 'At least one price cap is required'),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.includeInactive !== 'true') {
      filter.isActive = true;
    }

    const { page, limit, skip } = parsePagination(req.query, 50, 100);
    const [zones, total] = await Promise.all([
      Zone.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
      Zone.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Zones retrieved',
      data: zones,
      meta: buildPaginationMeta(total, page, limit),
    });
  })
);

router.post(
  '/',
  authenticate,
  authorize('ADMIN'),
  validate({ body: createZoneSchema }),
  asyncHandler(async (req, res) => {
    const { name, ward, coordinates, radiusKm, priceCaps } = req.body;
    const zone = await Zone.create({
      name,
      ward,
      center: { type: 'Point', coordinates },
      radiusKm,
      priceCaps,
    });

    await recordAudit({
      actor: req.user.id,
      action: 'ZONE_CREATED',
      target: 'Zone',
      targetId: zone._id,
      meta: { name, ward },
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Zone created successfully',
      data: zone,
    });
  })
);

router.patch(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  validate({ body: updateZoneSchema }),
  asyncHandler(async (req, res) => {
    const zone = await Zone.findById(req.params.id);
    if (!zone) {
      throw new ApiError(404, 'Zone not found');
    }

    if (req.body.name !== undefined) zone.name = req.body.name;
    if (req.body.ward !== undefined) zone.ward = req.body.ward;
    if (req.body.radiusKm !== undefined) zone.radiusKm = req.body.radiusKm;
    if (req.body.isActive !== undefined) zone.isActive = req.body.isActive;
    if (req.body.coordinates) {
      zone.center = { type: 'Point', coordinates: req.body.coordinates };
    }

    await zone.save();

    await recordAudit({
      actor: req.user.id,
      action: 'ZONE_UPDATED',
      target: 'Zone',
      targetId: zone._id,
      meta: req.body,
    });

    return sendSuccess(res, {
      message: 'Zone updated',
      data: zone,
    });
  })
);

router.put(
  '/:id/price-caps',
  authenticate,
  authorize('OFFICIAL', 'ADMIN'),
  validate({ body: updatePriceCapsSchema }),
  asyncHandler(async (req, res) => {
    const zone = await Zone.findById(req.params.id);
    if (!zone) {
      throw new ApiError(404, 'Zone not found');
    }

    const oldCaps = zone.priceCaps;
    zone.priceCaps = req.body.priceCaps;
    await zone.save();

    const reevalSummary = await reevaluateZoneListings(zone._id);

    await recordAudit({
      actor: req.user.id,
      action: 'PRICE_CAP_UPDATED',
      target: 'Zone',
      targetId: zone._id,
      meta: {
        zoneName: zone.name,
        oldCaps,
        newCaps: zone.priceCaps,
        ...reevalSummary,
      },
    });

    return sendSuccess(res, {
      message: `Price caps updated for ${zone.name} (${reevalSummary.reevaluatedListings} listings re-evaluated)`,
      data: {
        zone,
        reevaluation: reevalSummary,
      },
    });
  })
);

module.exports = router;

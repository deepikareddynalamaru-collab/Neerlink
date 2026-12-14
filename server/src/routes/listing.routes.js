const express = require('express');
const { z } = require('zod');
const { SupplierProfile, TankerListing } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { evaluateSupplierListings } = require('../services/capEvaluator');

const router = express.Router();

const createListingSchema = z.object({
  capacityLitres: z.coerce
    .number()
    .refine((v) => [3000, 6000, 9000, 12000, 15000, 20000].includes(v), {
      message: 'Capacity must be 3000, 6000, 9000, 12000, 15000, or 20000 litres',
    }),
  price: z.coerce.number().min(100).max(50000),
  etaMinutes: z.coerce.number().int().min(10).max(480).optional().default(45),
  isAvailable: z.boolean().optional().default(true),
  description: z.string().trim().max(300).optional().default(''),
});

const updateListingSchema = createListingSchema.partial();

router.post(
  '/',
  authenticate,
  authorize('SUPPLIER'),
  validate({ body: createListingSchema }),
  asyncHandler(async (req, res) => {
    const supplier = await SupplierProfile.findOne({ user: req.user.id });
    if (!supplier) {
      throw new ApiError(400, 'Please complete your supplier profile before adding listings');
    }

    const listing = await TankerListing.create({
      supplier: supplier._id,
      ...req.body,
    });

    await evaluateSupplierListings(supplier._id, { triggerViolationOnAboveCap: true });
    const updatedListing = await TankerListing.findById(listing._id);

    return sendSuccess(res, {
      statusCode: 201,
      message: updatedListing.isAboveCap
        ? 'Listing created (warning: price exceeds official zone cap)'
        : 'Tanker listing created',
      data: updatedListing,
    });
  })
);

router.patch(
  '/:id',
  authenticate,
  authorize('SUPPLIER'),
  validate({ body: updateListingSchema }),
  asyncHandler(async (req, res) => {
    const supplier = await SupplierProfile.findOne({ user: req.user.id });
    if (!supplier) {
      throw new ApiError(404, 'Supplier profile not found');
    }

    const listing = await TankerListing.findById(req.params.id);
    if (!listing) {
      throw new ApiError(404, 'Listing not found');
    }

    if (listing.supplier.toString() !== supplier._id.toString()) {
      throw new ApiError(403, 'You can only update your own tanker listings');
    }

    Object.assign(listing, req.body);
    await listing.save();

    await evaluateSupplierListings(supplier._id, { triggerViolationOnAboveCap: false });
    const updated = await TankerListing.findById(listing._id);

    return sendSuccess(res, {
      message: updated.isAboveCap
        ? 'Listing updated (warning: price exceeds official zone cap)'
        : 'Listing updated',
      data: updated,
    });
  })
);

router.delete(
  '/:id',
  authenticate,
  authorize('SUPPLIER'),
  asyncHandler(async (req, res) => {
    const supplier = await SupplierProfile.findOne({ user: req.user.id });
    if (!supplier) {
      throw new ApiError(404, 'Supplier profile not found');
    }

    const listing = await TankerListing.findById(req.params.id);
    if (!listing) {
      throw new ApiError(404, 'Listing not found');
    }

    if (listing.supplier.toString() !== supplier._id.toString()) {
      throw new ApiError(403, 'You can only delete your own tanker listings');
    }

    await listing.deleteOne();
    return sendSuccess(res, { message: 'Listing deleted' });
  })
);

module.exports = router;

const { SupplierProfile, TankerListing, User } = require('../models');
const { evaluateListingAcrossZones } = require('../utils/priceUtils');
const { notifyUser } = require('../utils/notifications');

/**
 * Re-evaluates all listings for a given supplier against their assigned zones.
 */
async function evaluateSupplierListings(supplierId, { triggerViolationOnAboveCap = false } = {}) {
  const supplier = await SupplierProfile.findById(supplierId).populate('zones');
  if (!supplier) return [];

  const listings = await TankerListing.find({ supplier: supplier._id });
  let newlyFlaggedCount = 0;

  for (const listing of listings) {
    const wasAboveCap = listing.isAboveCap;
    const { isAboveCap, worstPriceBadge } = evaluateListingAcrossZones(listing, supplier.zones || []);

    listing.isAboveCap = isAboveCap;
    listing.worstPriceBadge = worstPriceBadge;
    await listing.save();

    if (isAboveCap && (!wasAboveCap || triggerViolationOnAboveCap)) {
      newlyFlaggedCount += 1;
    }
  }

  if (newlyFlaggedCount > 0) {
    supplier.violationCount += newlyFlaggedCount;
    if (supplier.violationCount >= 3) {
      supplier.isFlaggedForReview = true;
    }
    await supplier.save();

    await notifyUser({
      userId: supplier.user,
      type: 'PRICE_WARNING',
      message: `Warning: ${newlyFlaggedCount} of your tanker listing(s) exceed the official zone price cap. Total violations: ${supplier.violationCount}.`,
      meta: { supplierId: supplier._id, violationCount: supplier.violationCount },
    });

    if (supplier.isFlaggedForReview) {
      const officials = await User.find({ role: { $in: ['OFFICIAL', 'ADMIN'] }, isActive: true }).select('_id');
      await Promise.all(
        officials.map((o) =>
          notifyUser({
            userId: o._id,
            type: 'PRICE_WARNING',
            message: `Supplier "${supplier.businessName}" auto-flagged for review (${supplier.violationCount} price cap violations).`,
            meta: { supplierId: supplier._id },
          })
        )
      );
    }
  }

  return listings;
}

/**
 * Instantly re-evaluates all listings in a zone when price caps change.
 */
async function reevaluateZoneListings(zoneId) {
  const suppliers = await SupplierProfile.find({ zones: zoneId }).populate('zones');
  let reevaluatedListings = 0;
  let flaggedSuppliers = 0;

  for (const supplier of suppliers) {
    const listings = await TankerListing.find({ supplier: supplier._id });
    let newViolations = 0;

    for (const listing of listings) {
      const wasAboveCap = listing.isAboveCap;
      const { isAboveCap, worstPriceBadge } = evaluateListingAcrossZones(listing, supplier.zones || []);

      listing.isAboveCap = isAboveCap;
      listing.worstPriceBadge = worstPriceBadge;
      await listing.save();
      reevaluatedListings += 1;

      if (isAboveCap && !wasAboveCap) {
        newViolations += 1;
      }
    }

    if (newViolations > 0) {
      supplier.violationCount += newViolations;
      if (supplier.violationCount >= 3) {
        supplier.isFlaggedForReview = true;
        flaggedSuppliers += 1;
      }
      await supplier.save();

      await notifyUser({
        userId: supplier.user,
        type: 'PRICE_WARNING',
        message: `Zone price cap updated: ${newViolations} of your listing(s) now exceed the official cap. Please adjust prices to avoid suspension.`,
        meta: { zoneId, supplierId: supplier._id },
      });
    }
  }

  return { reevaluatedListings, flaggedSuppliers };
}

module.exports = {
  evaluateSupplierListings,
  reevaluateZoneListings,
};

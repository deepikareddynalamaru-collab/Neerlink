/**
 * Compute price badge and cap details for a given price, capacity, and zone.
 * GREEN: price <= maxPrice (or no cap configured)
 * AMBER: maxPrice < price <= maxPrice * 1.10
 * RED: price > maxPrice * 1.10
 */
function evaluatePriceAgainstCap(price, capacityLitres, zone) {
  if (!zone || !Array.isArray(zone.priceCaps)) {
    return { badge: 'GREEN', maxPrice: null, isAboveCap: false, overCapPercent: 0 };
  }
  const capEntry = zone.priceCaps.find((c) => Number(c.capacityLitres) === Number(capacityLitres));
  if (!capEntry) {
    return { badge: 'GREEN', maxPrice: null, isAboveCap: false, overCapPercent: 0 };
  }
  const maxPrice = capEntry.maxPrice;
  if (price <= maxPrice) {
    return { badge: 'GREEN', maxPrice, isAboveCap: false, overCapPercent: 0 };
  }
  const overCapPercent = Number((((price - maxPrice) / maxPrice) * 100).toFixed(1));
  const badge = price <= maxPrice * 1.1 ? 'AMBER' : 'RED';
  return { badge, maxPrice, isAboveCap: true, overCapPercent };
}

function getWorstBadge(badges) {
  if (badges.includes('RED')) return 'RED';
  if (badges.includes('AMBER')) return 'AMBER';
  return 'GREEN';
}

/**
 * Evaluate a single listing across all zones served by its supplier.
 */
function evaluateListingAcrossZones(listing, supplierZones = []) {
  if (!supplierZones.length) {
    return { isAboveCap: false, worstPriceBadge: 'GREEN', zoneEvaluations: [] };
  }
  const zoneEvaluations = supplierZones.map((zone) => {
    const res = evaluatePriceAgainstCap(listing.price, listing.capacityLitres, zone);
    return {
      zoneId: zone._id,
      zoneName: zone.name,
      ...res,
    };
  });

  const isAboveCap = zoneEvaluations.some((e) => e.isAboveCap);
  const worstPriceBadge = getWorstBadge(zoneEvaluations.map((e) => e.badge));
  return { isAboveCap, worstPriceBadge, zoneEvaluations };
}

module.exports = {
  evaluatePriceAgainstCap,
  evaluateListingAcrossZones,
  getWorstBadge,
};

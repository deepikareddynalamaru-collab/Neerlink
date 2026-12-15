const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluatePriceAgainstCap, evaluateListingAcrossZones } = require('../server/src/utils/priceUtils');

const zone = (name, maxPrice) => ({
  _id: name, name, priceCaps: [{ capacityLitres: 6000, maxPrice }],
});

for (const [price, badge, percent] of [
  [999, 'GREEN', 0], [1000, 'GREEN', 0], [1001, 'AMBER', 0.1],
  [1100, 'AMBER', 10], [1101, 'RED', 10.1],
]) {
  test('price ' + price + ' against a cap of 1000 is ' + badge, () => {
    assert.deepEqual(evaluatePriceAgainstCap(price, 6000, zone('A', 1000)), {
      badge, maxPrice: 1000, isAboveCap: price > 1000, overCapPercent: percent,
    });
  });
}

test('one listing retains each zone result and reports the worst badge', () => {
  const result = evaluateListingAcrossZones({ price: 1100, capacityLitres: 6000 },
    [zone('A', 1000), zone('B', 900), zone('C', 1200)]);
  assert.equal(result.worstPriceBadge, 'RED');
  assert.equal(result.isAboveCap, true);
  assert.deepEqual(result.zoneEvaluations.map(z => [z.zoneId, z.badge]),
    [['A', 'AMBER'], ['B', 'RED'], ['C', 'GREEN']]);
});

test('a cap for another capacity does not apply', () => {
  assert.equal(evaluatePriceAgainstCap(1900, 12000, zone('A', 1000)).maxPrice, null);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterDetailedProperties, initialPropertyFilters, priceRangeError } from '../lib/property-filters.ts';
const properties = [
  { id: 'legacy', beds: 2, type: 'Apartment', price: 10000 },
  { id: 'owner', beds: 2, type: 'Apartment', price: 20000, details: { values: { furnishing: 'Semi furnished', listedBy: 'Owner', coveredParking: 0, openParking: 1 } } },
  { id: 'agent', beds: 4, type: 'Villa', price: 40000, details: { values: { furnishing: 'Fully furnished', listedBy: 'Agent', coveredParking: 0, openParking: 0 } } },
  { id: 'plot', beds: 0, type: 'Plot', price: 30000 },
  { id: 'studio', beds: 0, type: 'Apartment', price: 15000 },
];
const ids = filters => filterDetailedProperties(properties, { ...initialPropertyFilters, ...filters }).map(property => property.id);
test('default filters preserve all listings including legacy records', () => assert.equal(ids({}).length, 5));
test('unknown furnishing and parking never count as a confirmed feature', () => {
  assert.deepEqual(ids({ furnishing: 'Semi furnished' }), ['owner']);
  assert.deepEqual(ids({ parking: 'Available' }), ['owner']);
  assert.deepEqual(ids({ parking: 'No parking' }), ['agent']);
});
test('bedroom filters support studios and 4+ without counting plots as studios', () => {
  assert.deepEqual(ids({ bedrooms: '0' }), ['studio']);
  assert.deepEqual(ids({ bedrooms: '4+' }), ['agent']);
});
test('combined advertiser, price and configuration filters respect all criteria', () => {
  assert.deepEqual(ids({ listedBy: 'Owner', bedrooms: '2', minimum: '18000', maximum: '22000' }), ['owner']);
  assert.deepEqual(ids({ listedBy: 'Agent', parking: 'Available' }), []);
});
test('sorting does not mutate source order and invalid price ranges are explained', () => {
  const original = properties.map(property => property.id);
  assert.deepEqual(ids({ sort: 'high' }), ['agent', 'plot', 'owner', 'studio', 'legacy']);
  assert.deepEqual(properties.map(property => property.id), original);
  assert.ok(priceRangeError({ ...initialPropertyFilters, minimum: '100', maximum: '10' }));
  assert.ok(priceRangeError({ ...initialPropertyFilters, minimum: '-1' }));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { furnishingPrices } from '../lib/furnishing-prices.ts';
import { parseAdminProperty } from '../src/admin-property.ts';

const property = { title: 'Test Jaipur apartment', type: 'Apartment', purpose: 'Buy', city: 'Jaipur', locality: 'Sodala', price: 7000000, area: 1350, beds: 3, baths: 0, image: '/images/properties/living.jpg', description: 'A spacious apartment for sale with clear furnishing options and property details.', details: { values: { semiFurnishedPrice: 7000000, fullyFurnishedPrice: 7500000 } } };
test('furnishing options retain separate validated sale prices and are editable', () => {
  const parsed = parseAdminProperty({ property }).property;
  assert.deepEqual(furnishingPrices(parsed), [{ label: 'Semi-furnished', price: 7000000 }, { label: 'Fully furnished', price: 7500000 }]);
  assert.throws(() => parseAdminProperty({ property: { ...property, details: { values: { semiFurnishedPrice: -1 } } } }));
  assert.deepEqual(furnishingPrices({ ...parsed, purpose: 'Rent' }), []);
  assert.deepEqual(furnishingPrices({ ...parsed, type: 'Plot' }), []);
});
test('existing imported prices work without inventing options for other listings', () => {
  const legacy = { ...property, details: undefined, description: 'The seller quotes a final price of INR 70 lakh for the semi-furnished option and a fully furnished option at INR 75 lakh.' };
  assert.deepEqual(furnishingPrices(legacy).map(p => p.price), [7000000, 7500000]);
  assert.deepEqual(furnishingPrices({ ...legacy, description: 'A semi-furnished 3 BHK priced at INR 70 lakh.' }), []);
  assert.deepEqual(furnishingPrices({ ...legacy, details: { values: { semiFurnishedPrice: '', fullyFurnishedPrice: '' } } }), []);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAdminProperty } from '../src/admin-property.ts';
import { propertyPrice } from '../lib/property-pricing.ts';
import { propertyAreaLabel } from '../lib/properties.ts';
const base = { title: 'Plots near Mahindra World City', city: 'Jaipur', locality: 'Ajmer Road', type: 'Plot', purpose: 'Buy', price: 0, area: 0, image: '/images/property-unavailable.svg', description: 'Residential and commercial plots with sizes available on enquiry.', pricing: { basis: 'per-gaj', ratePerGaj: 34900 } };
test('rate-only plot listings do not invent plot sizes or total asking prices', () => {
  const { property } = parseAdminProperty({ property: base });
  assert.equal(property.area, 0);
  assert.equal(property.price, 0);
  assert.equal(propertyPrice(property).totalText, 'Contact for plot price');
  assert.match(propertyPrice(property).text, /34,900/);
  assert.equal(propertyAreaLabel(property), 'Contact for available sizes');
  assert.throws(() => parseAdminProperty({ property: { ...base, type: 'Apartment', beds: 2, baths: 2 } }), /area/);
  assert.throws(() => parseAdminProperty({ property: { ...base, pricing: {} } }), /price per gaj/);
});

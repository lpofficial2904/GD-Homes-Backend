import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isJaipurCity, SERVICE_CITY, JAIPUR_AREAS } from '../lib/service-area.ts';
import { seedProperties } from '../lib/properties.ts';

test('Jaipur city input accepts case and whitespace variations', () => {
  for (const city of ['Jaipur', ' jaipur ', 'JAIPUR', 'Jaipur, Rajasthan']) assert.equal(isJaipurCity(city), true);
  assert.equal(SERVICE_CITY, 'Jaipur');
});
test('other cities and misleading partial names are rejected', () => {
  for (const city of ['Delhi', 'Mumbai', 'Jaipur Road, Delhi', 'Not Jaipur', '', null, 123]) assert.equal(isJaipurCity(city), false);
});
test('all current sample properties belong to Jaipur', () => {
  assert.equal(seedProperties.length, 6);
  assert.ok(seedProperties.every(property => isJaipurCity(property.city)));
  assert.ok(seedProperties.every(property => JAIPUR_AREAS.includes(property.locality)));
  assert.ok(seedProperties.every(property => typeof property.latitude === 'number' && typeof property.longitude === 'number'));
});

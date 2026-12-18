import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceKm, hasMapPoint, searchProperties, formatDistance } from '../lib/nearby.ts';

const origin = { latitude: 0, longitude: 0 };
const base = { purpose: 'All', type: 'All', query: '', budget: 'All', sort: 'recommended', origin, radiusKm: 5 };
const property = (id, point, extra = {}) => ({ id, title: id, city: 'City', locality: 'Area', purpose: 'Buy', type: 'Apartment', price: 100, featured: false, ...point, ...extra });
test('great-circle distance is zero at the same location', () => {
  assert.equal(distanceKm(origin, origin), 0);
});
test('one degree at the equator is approximately 111.195 km', () => {
  assert.ok(Math.abs(distanceKm(origin, { latitude: 0, longitude: 1 }) - 111.195) < 0.01);
});
test('distance is stable across the date line and antipodes', () => {
  assert.ok(distanceKm({ latitude: 0, longitude: 179.99 }, { latitude: 0, longitude: -179.99 }) < 3);
  assert.ok(Number.isFinite(distanceKm(origin, { latitude: 0, longitude: 180 })));
});
test('nearby search crosses city/locality names and sorts nearest first', () => {
  const far = property('far', { latitude: 0.03, longitude: 0 }, { city: 'Other City' });
  const close = property('close', { latitude: 0.01, longitude: 0 }, { locality: 'Other Area' });
  const results = searchProperties([far, close], { ...base, query: 'A completely different city' });
  assert.deepEqual(results.map(p => p.id), ['close', 'far']);
  assert.ok(results[0].distanceKm < results[1].distanceKm);
  assert.equal(far.distanceKm, undefined);
});
test('out-of-radius and unmapped properties never appear as nearby', () => {
  const results = searchProperties([property('far', { latitude: 1, longitude: 0 }), property('unmapped', {}), property('here', origin)], base);
  assert.deepEqual(results.map(p => p.id), ['here']);
});
test('purpose, type and budget still apply to geographic search', () => {
  const entries = [property('buy', origin), property('rent', origin, { purpose: 'Rent', price: 50 }), property('villa', origin, { type: 'Villa' })];
  assert.deepEqual(searchProperties(entries, { ...base, purpose: 'Rent', type: 'Apartment', budget: '60' }).map(p => p.id), ['rent']);
  assert.equal(searchProperties(entries, { ...base, budget: '10' }).length, 0);
});
test('expanding a radius adds only properties inside the new boundary', () => {
  const entries = [property('near', { latitude: 0.01, longitude: 0 }), property('further', { latitude: 0.1, longitude: 0 })];
  assert.equal(searchProperties(entries, base).length, 1);
  assert.equal(searchProperties(entries, { ...base, radiusKm: 25 }).length, 2);
});
test('manual city search still includes listings without coordinates', () => {
  assert.equal(searchProperties([property('manual', {}, { city: 'Jaipur' })], { ...base, origin: null, query: 'jaipur' }).length, 1);
});
test('zero is a valid coordinate but null, strings and out-of-range values are not', () => {
  assert.equal(hasMapPoint(origin), true);
  for (const point of [{ latitude: null, longitude: 0 }, { latitude: '0', longitude: 0 }, { latitude: 91, longitude: 0 }, { latitude: 0, longitude: 181 }, { latitude: NaN, longitude: 0 }]) assert.equal(hasMapPoint(point), false);
});
test('invalid radius yields no nearby results', () => {
  assert.equal(searchProperties([property('here', origin)], { ...base, radiusKm: -1 }).length, 0);
});
test('an invalid origin never falls back to showing unrelated city results', () => {
  assert.deepEqual(searchProperties([property('unrelated', {})], { ...base, origin: { latitude: 999, longitude: 0 } }), []);
});
test('price sorting and saved filtering work within the radius', () => {
  const entries = [property('expensive', origin, { price: 200 }), property('cheap', origin, { price: 50 })];
  assert.deepEqual(searchProperties(entries, { ...base, sort: 'low' }).map(p => p.id), ['cheap', 'expensive']);
  assert.deepEqual(searchProperties(entries, { ...base, onlySaved: true, savedIds: ['expensive'] }).map(p => p.id), ['expensive']);
});
test('distance formatting distinguishes metres and kilometres', () => {
  assert.equal(formatDistance(0.125), '125 m');
  assert.equal(formatDistance(2.345), '2.3 km');
});

test('nearest-first browse retains far and unmapped listings without assigning invented distances', () => {
  const entries = [property('unmapped', {}, { featured: true }), property('far', { latitude: 1, longitude: 0 }), property('close', { latitude: .01, longitude: 0 })];
  const result = searchProperties(entries, { ...base, includeAllByDistance: true });
  assert.deepEqual(result.map(p => p.id), ['close', 'far', 'unmapped']);
  assert.equal(result[2].distanceKm, undefined);
  assert.ok(result[1].distanceKm > base.radiusKm);
  assert.deepEqual(searchProperties(entries, { ...base, includeAllByDistance: false }).map(p => p.id), ['close']);
  assert.deepEqual(searchProperties(entries, { ...base, includeAllByDistance: true, onlySaved: true, savedIds: ['far', 'unmapped'] }).map(p => p.id), ['far', 'unmapped']);
});

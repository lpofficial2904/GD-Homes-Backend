import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nearestNamedArea } from '../lib/local-area.ts';
const dataset = JSON.parse(readFileSync(new URL('../lib/geo/jaipur-localities.json', import.meta.url), 'utf8'));

test('supplied Jaipur test point resolves to a real nearby named place', () => {
  const area = nearestNamedArea(26.85412, 75.72347, dataset.places);
  assert.equal(area.name, 'Shringarpura');
  assert.ok(area.distanceKm < 0.3);
  assert.ok(dataset.places.some(place => place.id === area.id));
});
test('changing coordinates changes the nearest area', () => {
  const first = dataset.places.find(place => place.name === 'Watika');
  assert.equal(nearestNamedArea(first.latitude, first.longitude, dataset.places).name, 'Watika');
  assert.notEqual(nearestNamedArea(first.latitude, first.longitude, dataset.places).name, 'Shringarpura');
});
test('far outside map coverage does not get a fabricated Jaipur label', () => {
  assert.equal(nearestNamedArea(0, 0, dataset.places), null);
  assert.equal(nearestNamedArea(99, 0, dataset.places), null);
});
test('nearest place must be within three kilometres', () => {
  const places = [{ id: 'a', name: 'Test Village', type: 'PPL', latitude: 0, longitude: 0 }];
  assert.equal(nearestNamedArea(0.04, 0, places), null);
  assert.equal(nearestNamedArea(0.01, 0, places).name, 'Test Village');
});

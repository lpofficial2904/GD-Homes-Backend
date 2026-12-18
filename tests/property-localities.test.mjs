import { test } from 'node:test';
import assert from 'node:assert/strict';
import { propertyLocalities, matchesLocality } from '../lib/property-localities.ts';

test('location chips come from published records, group roads and deduplicate repeated IDs', () => {
  const properties = [
    { id: 'a', locality: 'Diggi Road' },
    { id: 'b', locality: 'Harsuliya, Diggi Road, Jaipur', status: 'published' },
    { id: 'b', locality: 'Diggi Road' },
    { id: 'c', locality: 'Ajmer Raod, Jaipur' },
    { id: 'd', locality: 'Sodala' },
    { id: 'hidden', locality: 'Hidden locality', status: 'draft' },
  ];
  assert.deepEqual(propertyLocalities(properties), [
    { label: 'Ajmer Road', propertyIds: ['c'] },
    { label: 'Diggi Road', propertyIds: ['a', 'b'] },
    { label: 'Sodala', propertyIds: ['d'] },
  ]);
  assert.equal(matchesLocality(properties[1], 'Diggi Road'), true);
  assert.equal(matchesLocality(properties[2], 'Ajmer Road'), false);
  assert.equal(matchesLocality(properties[3], 'Ajmer Road'), true);
});
test('new locations appear and removed or relocated properties update the groups', () => {
  assert.deepEqual(propertyLocalities([{ id: 'new', locality: '  New Locality, Jaipur ' }]), [{ label: 'New Locality', propertyIds: ['new'] }]);
  assert.deepEqual(propertyLocalities([]), []);
  assert.deepEqual(propertyLocalities([{ id: 'new', locality: 'Other locality' }]), [{ label: 'Other locality', propertyIds: ['new'] }]);
});

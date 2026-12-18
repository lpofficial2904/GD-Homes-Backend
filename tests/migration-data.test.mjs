import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storageMode } from '../lib/storage-config.ts';
import { validateMigrationData, mergeMigrationData } from '../lib/migration-data.ts';
const source = () => ({ properties: [{ id: 'p1', reference: 'GD-PROP-000101', title: 'Original plot', image: '/images/a.png' }], enquiries: [{ id: 'e1', reference: 'GD-ENQ-1', name: 'Customer', email: 'customer@example.com', propertyId: 'p1', propertySnapshot: { id: 'p1', reference: 'GD-PROP-000101', title: 'Original plot' } }], listingContacts: { p1: { name: 'Owner', email: 'owner@example.com', phone: '9999999999' } }, deletedProperties: [] });
test('MongoDB is selected when configured; invalid configuration never silently falls back to JSON', () => {
  assert.equal(storageMode({}), 'json');
  assert.equal(storageMode({ MONGODB_URI: 'mongodb://example' }), 'mongodb');
  assert.equal(storageMode({ DATA_STORAGE: 'json', MONGODB_URI: 'mongodb://example' }), 'json');
  assert.throws(() => storageMode({ DATA_STORAGE: 'mongodb' }), /MONGODB_URI/);
  assert.throws(() => storageMode({ DATA_STORAGE: 'invalid' }));
});
test('migration is repeatable and preserves IDs, contacts and historical enquiry snapshots', () => {
  const input = validateMigrationData(source());
  const target = { properties: [], enquiries: [] };
  assert.deepEqual(mergeMigrationData(target, input), { properties: 1, enquiries: 1, contacts: 1, deleted: 0 });
  target.properties[0].title = 'New database edit';
  target.enquiries[0].status = 'contacted';
  assert.deepEqual(mergeMigrationData(target, input), { properties: 0, enquiries: 0, contacts: 0, deleted: 0 });
  assert.equal(target.properties[0].title, 'New database edit');
  assert.equal(target.enquiries[0].status, 'contacted');
  assert.equal(target.enquiries[0].propertySnapshot.title, 'Original plot');
  assert.equal(target.listingContacts.p1.email, 'owner@example.com');
  assert.equal(input.properties[0].title, 'Original plot');
});
test('migration cannot resurrect database deletions or reassign an existing reference', () => {
  const target = { properties: [], enquiries: [], deletedProperties: [{ id: 'p1', reference: 'GD-PROP-000101' }] };
  mergeMigrationData(target, source()); assert.equal(target.properties.length, 0); assert.equal(target.enquiries.length, 1);
  assert.throws(() => mergeMigrationData({ properties: [{ id: 'other', reference: 'GD-PROP-000101' }], enquiries: [] }, source()), /reference conflicts/);
});
test('invalid and duplicate source records are rejected before migration writes', () => {
  for (const value of [null, {}, { properties: [], enquiries: [], deletedProperties: {} }, { ...source(), properties: [...source().properties, ...source().properties] }, { ...source(), properties: [{ id: '__proto__', title: 'Bad', image: '/x' }] }]) assert.throws(() => validateMigrationData(value));
});

test('public website settings never expose unrecognised or private database fields', async () => {
  const { publicSiteSettings } = await import('../lib/site-settings.ts');
  const result = publicSiteSettings({ name: 'GD Homes', address: 'Updated office address', SMTP_PASS: 'private', ADMIN_PASSWORD_HASH: 'private', email: { invalid: true } });
  assert.equal(result.address, 'Updated office address');
  assert.equal(result.email, 'info@gdhomes.in');
  assert.equal(result.SMTP_PASS, undefined);
  assert.equal(result.ADMIN_PASSWORD_HASH, undefined);
});

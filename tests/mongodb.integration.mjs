import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

test('MongoDB transactions, GridFS, credentials and repeatable migration work end to end', { timeout: 180000, skip: !process.env.MONGODB_TEST_URI && 'Set MONGODB_TEST_URI to run isolated MongoDB integration tests.' }, async () => {
  const old = { MONGODB_URI: process.env.MONGODB_URI, MONGODB_DB: process.env.MONGODB_DB, DATA_STORAGE: process.env.DATA_STORAGE };
  process.env.MONGODB_URI = process.env.MONGODB_TEST_URI; process.env.MONGODB_DB = 'gdhomes_integration_' + randomUUID().replaceAll('-', ''); process.env.DATA_STORAGE = 'mongodb';
  const { getMongoDatabase, closeMongo } = await import('../lib/mongodb.ts');
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'gdhomes-mongodb-test-'));
  let server;
  try {
    const { readStore, updateStore } = await import('../lib/store.ts');
    const { nextPropertyReference } = await import('../lib/readable-references.ts');
    const { savePropertyMedia, readPropertyMedia } = await import('../lib/property-media.ts');
    const { readCredential, saveCredential, hashPassword, verifyPassword } = await import('../src/admin-auth.ts');
    const { createApp } = await import('../src/app.ts');
    const { readSiteSettings } = await import('../lib/site-settings.ts');
    assert.equal((await readStore()).properties.length, 0);
    const property = { id: 'first', title: 'Test Jaipur Plot', city: 'Jaipur', locality: 'Diggi Road', purpose: 'Buy', type: 'Plot', price: 425000, area: 450, beds: 0, baths: 0, image: '/images/a.png', description: 'A residential plot used only in isolated database tests.', featured: true };
    await Promise.all(['first', 'second'].map(id => updateStore(data => {
      data.properties.push({ ...property, id, reference: nextPropertyReference(data.properties) });
      data.listingContacts ??= {}; data.listingContacts[id] = { name: 'Owner', phone: '9999999999', email: 'owner@example.com' };
    })));
    const saved = await readStore(); assert.equal(saved.properties.length, 2); assert.equal(new Set(saved.properties.map(row => row.reference)).size, 2);
    assert.equal(saved.listingContacts.first.email, 'owner@example.com');
    await assert.rejects(updateStore(data => { data.properties[0].title = 'Should roll back'; throw new Error('Abort'); }), /Abort/);
    assert.equal((await readStore()).properties[0].title, property.title);
    const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1EAAAAASUVORK5CYII=', 'base64');
    const [imageUrl] = await savePropertyMedia([new File([image], 'photo.png', { type: 'image/png' })], false);
    assert.deepEqual(await readPropertyMedia(imageUrl.split('/').pop()), image);
    const [pdfUrl] = await savePropertyMedia([new File(['%PDF-1.7\n%%EOF'], 'brochure.pdf')], true);
    assert.match((await readPropertyMedia(pdfUrl.split('/').pop())).toString(), /PDF/);
    assert.equal(await readPropertyMedia('../../.env'), null);
    const passwordHash = hashPassword('Isolated-test-only-password');
    await saveCredential({ username: 'test-admin', passwordHash, updatedAt: new Date().toISOString() });
    assert.ok(verifyPassword('Isolated-test-only-password', (await readCredential()).passwordHash));
    server = createApp().listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    const catalogue = await (await fetch(origin + '/api/properties')).json(); assert.equal(catalogue.length, 2); assert.equal(catalogue[0]._id, undefined);
    const file = await fetch(origin + imageUrl); assert.equal(file.headers.get('content-type'), 'image/png'); assert.deepEqual(Buffer.from(await file.arrayBuffer()), image);
    const name = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.png';
    await fs.writeFile(path.join(directory, name), image);
    const input = { properties: [{ ...property, id: 'migrated', reference: 'GD-PROP-000901', image: '/api/property-media/' + name }], enquiries: [{ id: 'migrated-enquiry', reference: 'GD-ENQ-20261218-0009', propertyId: 'migrated', name: 'Customer', email: 'customer@example.com', phone: '9999999999', message: 'A test enquiry', createdAt: new Date().toISOString(), propertySnapshot: { id: 'migrated', title: property.title, reference: 'GD-PROP-000901' } }], listingContacts: { migrated: { name: 'Owner', phone: '9999999999', email: 'owner@example.com' } } };
    const source = path.join(directory, 'source.json'); await fs.writeFile(source, JSON.stringify(input));
    const run = () => promisify(execFile)(process.execPath, ['scripts/migrate-mongodb.mjs', '--source', source, '--media-dir', directory, '--skip-admin'], { cwd: fileURLToPath(new URL('../', import.meta.url)), env: process.env, timeout: 60000 });
    await run();
    await updateStore(data => { data.properties.find(row => row.id === 'migrated').title = 'A newer admin edit'; });
    await run();
    const result = await readStore(); assert.equal(result.properties.length, 3); assert.equal(result.enquiries.length, 1);
    assert.equal(result.properties.find(row => row.id === 'migrated').title, 'A newer admin edit');
    assert.equal(result.enquiries[0].propertySnapshot.title, property.title);
    assert.equal(result.listingContacts.migrated.email, 'owner@example.com');
    const db = await getMongoDatabase(); assert.equal(await db.collection('property_media.files').countDocuments({ filename: name }), 1);
    assert.equal((await readSiteSettings()).email, 'info@gdhomes.in');
    assert.equal(await db.collection('migration_runs').countDocuments(), 1);
  } finally {
    server?.closeAllConnections(); if (server) await new Promise(resolve => server.close(resolve));
    try { const database = await getMongoDatabase(); assert.ok(database.databaseName.startsWith('gdhomes_integration_')); await database.dropDatabase(); } finally { await closeMongo(); }
    for (const [key, value] of Object.entries(old)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
    const target = path.resolve(directory); assert.ok(target.startsWith(path.resolve(os.tmpdir(), 'gdhomes-mongodb-test-'))); await fs.rm(target, { recursive: true, force: true });
  }
});

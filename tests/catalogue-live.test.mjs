import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCatalogueHub, publicCatalogueRevision } from '../lib/catalogue-live.ts';
import { createApp } from '../src/app.ts';
const property = { id: 'test', city: 'Jaipur', status: 'published', title: 'Original title', price: 100 };

test('public revision changes for property edits, publish, archive and delete, but excludes private drafts', () => {
  const original = publicCatalogueRevision([property]);
  assert.match(original, /^[a-f0-9]{64}$/);
  assert.equal(original, publicCatalogueRevision([property, { ...property, id: 'draft', status: 'draft' }]));
  assert.notEqual(original, publicCatalogueRevision([{ ...property, title: 'Edited title' }]));
  assert.notEqual(original, publicCatalogueRevision([{ ...property, presentation: { cardBadge: 'New launch' } }]));
  assert.notEqual(original, publicCatalogueRevision([{ ...property, status: 'archived' }]));
  assert.notEqual(original, publicCatalogueRevision([]));
  assert.notEqual(original, publicCatalogueRevision([property, { ...property, id: 'new' }]));
});

test('public stream sends revision events for edits and disables proxy buffering', async () => {
  let properties = [property];
  const app = createApp({ readCatalogue: async () => properties });
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  let reader;
  try {
    const response = await fetch(origin + '/api/catalogue-events', { signal: controller.signal });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /text\/event-stream/);
    assert.equal(response.headers.get('x-accel-buffering'), 'no');
    reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    const original = publicCatalogueRevision(properties);
    while (!text.includes(original)) text += decoder.decode((await reader.read()).value);
    properties = [{ ...property, price: 250 }];
    const next = publicCatalogueRevision(properties);
    while (!text.includes(next)) text += decoder.decode((await reader.read()).value);
    assert.match(text, /event: catalogue/);
    const revisionResponse = await fetch(origin + '/api/catalogue-revision');
    assert.equal(revisionResponse.headers.get('cache-control'), 'no-store');
    assert.equal((await revisionResponse.json()).revision, next);
    assert.ok(!text.includes('Original title'));
  } finally {
    clearTimeout(timeout); controller.abort(); await reader?.cancel().catch(() => {});
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  }
});
test('shared catalogue hub broadcasts one revision per change and cleans up subscriptions', async () => {
  let properties = [property], reads = 0;
  const hub = createCatalogueHub(async () => { reads++; return properties; }, 60000);
  const first = [], second = [];
  const offFirst = hub.subscribe(value => first.push(value));
  const offSecond = hub.subscribe(value => second.push(value));
  try {
    await hub.check(); assert.equal(reads, 1); assert.equal(first.length, 1); assert.deepEqual(first, second);
    await hub.check(); assert.equal(first.length, 1);
    properties = [{ ...property, price: 200 }];
    await hub.check(); assert.equal(first.length, 2); assert.deepEqual(first, second);
    offSecond(); properties = []; await hub.check(); assert.equal(first.length, 3); assert.equal(second.length, 2);
  } finally { offFirst(); offSecond(); }
});

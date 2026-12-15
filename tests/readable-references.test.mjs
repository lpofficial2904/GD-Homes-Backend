import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ts = require('typescript');
const code = ts.transpileModule(readFileSync(new URL('../lib/readable-references.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const compiled = { exports: {} };
new Function('module', 'exports', code)(compiled, compiled.exports);
const { ensureReadableReferences, nextPropertyReference, nextEnquiryReference } = compiled.exports;

test('migration assigns readable unique references while retaining IDs and relationships', () => {
  const data = { properties: [{ id: 'vizata-enclave-sanganer-plots' }, { id: 'gd-jp-101' }, { id: 'gd-jp-102' }], enquiries: [{ id: 'original-uuid', propertyId: 'gd-jp-101', createdAt: '2026-12-15T07:00:00Z', propertySnapshot: { id: 'gd-jp-101', title: 'Original title' } }] };
  ensureReadableReferences(data);
  assert.equal(data.properties[1].reference, 'GD-PROP-000101');
  assert.equal(data.properties[0].reference, 'GD-PROP-000103');
  assert.equal(data.enquiries[0].reference, 'GD-ENQ-20261215-0001');
  assert.equal(data.enquiries[0].id, 'original-uuid');
  assert.equal(data.enquiries[0].propertyId, 'gd-jp-101');
  assert.equal(data.enquiries[0].propertySnapshot.reference, 'GD-PROP-000101');
  const first = JSON.stringify(data);
  ensureReadableReferences(data);
  assert.equal(JSON.stringify(data), first);
});
test('new references advance existing sequences and use the India date', () => {
  assert.equal(nextPropertyReference([{ id: 'a', reference: 'GD-PROP-000103' }]), 'GD-PROP-000104');
  assert.equal(nextEnquiryReference([{ reference: 'GD-ENQ-20261216-0007' }], '2026-12-15T19:00:00Z'), 'GD-ENQ-20261216-0008');
  assert.equal(nextEnquiryReference([{ reference: 'GD-ENQ-20261215-0007' }], '2026-12-15T19:00:00Z'), 'GD-ENQ-20261216-0001');
});
test('backfill handles duplicate references without collisions', () => {
  const data = { properties: [{ id: 'first', reference: 'GD-PROP-000101' }, { id: 'gd-jp-101' }, { id: 'third', reference: 'GD-PROP-000101' }], enquiries: [{ id: 'one', propertyId: null, reference: 'GD-ENQ-20261215-0001', createdAt: '2026-12-15T07:00:00Z' }, { id: 'two', propertyId: null, reference: 'GD-ENQ-20261215-0001', createdAt: '2026-12-15T07:00:00Z' }] };
  ensureReadableReferences(data);
  assert.equal(new Set(data.properties.map(p => p.reference)).size, 3);
  assert.equal(new Set(data.enquiries.map(e => e.reference)).size, 2);
});

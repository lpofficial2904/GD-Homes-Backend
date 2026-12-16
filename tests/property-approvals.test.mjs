import { test } from 'node:test';
import assert from 'node:assert/strict';
import { propertyApprovalHighlights } from '../lib/property-approvals.ts';

test('explicit JDA and RERA approval claims appear as advertiser declarations', () => {
  const result = propertyApprovalHighlights({ details: { values: { approvedBy: 'JDA approval advertised by the seller; approval reference not supplied.', reraStatus: 'RERA approval advertised; registration number not supplied.' } } });
  assert.deepEqual(result.map(item => item.value), ['JDA approved', 'RERA approved']);
  assert.ok(result.every(item => item.label === 'Advertiser declared'));
});
test('missing, pending and nearby-colony mentions never create approval badges', () => {
  for (const values of [{}, { approvedBy: 'Near JDA colony', reraStatus: 'Not provided' }, { approvedBy: 'JDA approval pending', reraStatus: 'Not registered' }, { approvedBy: 'Not JDA approved', reraStatus: 'RERA approval pending' }]) {
    assert.equal(propertyApprovalHighlights({ details: { values } }).length, 0);
  }
});
test('admin-hidden fields remain hidden and registered RERA information keeps its wording', () => {
  assert.equal(propertyApprovalHighlights({ details: { values: { approvedBy: 'JDA', reraStatus: 'Registered' }, hiddenFields: ['approvedBy', 'reraStatus'] } }).length, 0);
  assert.equal(propertyApprovalHighlights({ details: { values: { reraStatus: 'Registered' } } })[0].value, 'RERA registered');
});

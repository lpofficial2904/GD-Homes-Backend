import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enquiryCategory, filterEnquiries } from '../lib/enquiry-category.ts';

const common = { name: 'A customer', phone: '9999999999', email: 'customer@example.com', message: '', createdAt: '2026-12-18T06:00:00Z' };
const entries = [
  { ...common, id: 'property', propertyId: 'listing-123', enquiryType: 'property', reference: 'GD-ENQ-P', status: 'new', propertySnapshot: { title: 'Jaipur Plot', reference: 'GD-PROP-123' } },
  { ...common, id: 'contact', propertyId: null, enquiryType: 'general', reference: 'GD-ENQ-C', status: 'new', purpose: 'Buy', location: 'Narayan Vihar' },
  { ...common, id: 'legacy-property', propertyId: 'deleted-listing', status: 'contacted' },
  { ...common, id: 'legacy-contact', propertyId: null, emailDelivery: { status: 'failed' } },
];
test('specific property enquiries and general contact enquiries are separate, including old records', () => {
  assert.deepEqual(filterEnquiries(entries, { category: 'property' }).map(entry => entry.id), ['property', 'legacy-property']);
  assert.deepEqual(filterEnquiries(entries, { category: 'contact' }).map(entry => entry.id), ['contact', 'legacy-contact']);
  assert.equal(enquiryCategory({ propertyId: null, propertySnapshot: { title: 'Deleted property' } }), 'property');
  assert.equal(filterEnquiries(entries).length, 4);
});
test('search, status and email failure filters stay within the selected enquiry category', () => {
  assert.deepEqual(filterEnquiries(entries, { category: 'contact', query: 'narayan', status: 'new' }).map(entry => entry.id), ['contact']);
  assert.deepEqual(filterEnquiries(entries, { category: 'property', query: 'GD-PROP-123' }).map(entry => entry.id), ['property']);
  assert.equal(filterEnquiries(entries, { category: 'contact', query: 'Jaipur Plot' }).length, 0);
  assert.deepEqual(filterEnquiries(entries, { category: 'contact', status: 'mail_failed' }).map(entry => entry.id), ['legacy-contact']);
  assert.equal(entries[2].enquiryType, undefined);
});

test('email subjects identify property and contact enquiries separately without sending mail', async () => {
  const { enquiryEmailContent } = await import('../lib/enquiry-email.ts');
  const contact = enquiryEmailContent({ ...entries[1], reference: 'GD-ENQ-C' });
  assert.match(contact.subject, /Contact enquiry/);
  assert.match(contact.text, /Enquiry category: Contact enquiry/);
  const legacyProperty = enquiryEmailContent({ ...entries[2], reference: 'GD-ENQ-P' });
  assert.match(legacyProperty.subject, /Property enquiry/);
  assert.match(legacyProperty.text, /Enquiry category: Property enquiry/);
});

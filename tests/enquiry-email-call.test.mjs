import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enquiryEmailContent } from '../lib/enquiry-email.ts';

const enquiry = { id: 'sample', propertyId: null, enquiryType: 'general', name: 'Sample customer', email: 'customer@example.com', phone: '99999 99999', message: 'Please call me.', createdAt: '2026-12-18T08:00:00Z' };
test('private notification includes the visit preference without claiming a confirmed booking',()=>{
 const email=enquiryEmailContent({...enquiry,request:{kind:'site_visit',preferredDate:'2026-12-24'}});
 assert.ok(email.text.includes('Site visit request'));assert.ok(email.text.includes('2026-12-24'));assert.ok(!email.text.includes('Booking confirmed'));
});
test('property and contact enquiry emails link the call button to the customer', () => {
  for (const propertyId of [null, 'property-one']) {
    const email = enquiryEmailContent({ ...enquiry, propertyId });
    assert.match(email.html, /href="tel:\+919999999999"[^>]*>Call customer<\/a>/);
    assert.match(email.html, /href="tel:\+919999999999"[^>]*>99999 99999<\/a>/);
    assert.ok(email.text.includes('Call customer: tel:+919999999999'));
    assert.ok(email.html.indexOf('>Call customer</a>') < email.html.indexOf('Enquiry reference'));
  }
});
test('international phone formatting is preserved and malicious or missing numbers never become call links', () => {
  const formatted = enquiryEmailContent({ ...enquiry, phone: '+91 (99999) 99999' });
  assert.ok(formatted.html.includes('href="tel:+919999999999"'));
  for (const phone of ['', 'javascript:alert(1)', '9999999999" onclick="bad()']) {
    const email = enquiryEmailContent({ ...enquiry, phone, name: '<b>Customer</b>' });
    assert.ok(!email.html.includes('href="tel:'));
    assert.ok(!email.html.includes('<b>Customer</b>'));
  }
});

import * as requestTypes from '../lib/enquiry-request.ts';
import * as propertyUrls from '../lib/property-url.ts';
﻿import { defaultSiteSettings } from '../lib/public-business.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ts = require('typescript');
function load(relative, imports = {}) {
  const code = ts.transpileModule(readFileSync(new URL(relative, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const compiled = { exports: {} };
  new Function('require', 'module', 'exports', code)(key => { key = key.replace(/\.ts$/, '').replace(/^\.\.\/lib\//, '@shared/'); if(key==='./enquiry-request')return requestTypes; if (key in imports) return imports[key]; if (key === './site-settings') return { readSiteSettings: async () => defaultSiteSettings }; if (key === './public-business') return { defaultSiteSettings }; if (key === './enquiry-category') return load('../lib/enquiry-category.ts'); throw new Error(key); }, compiled, compiled.exports);
  return compiled.exports;
}
const companyContact = load('../lib/company-contact.ts');
const references = load('../lib/readable-references.ts');
const propertyHelpers = load('../lib/properties.ts');
const pricing = load('../lib/property-pricing.ts', { './properties': propertyHelpers });
const enquiryHelpers = load('../lib/property-enquiry-message.ts', { './company-contact': companyContact, './properties': propertyHelpers, './property-pricing': pricing });


function api(emailStatus = 'sent') {
  const property = { id: 'vizata', title: 'VIZATA ENCLAVE', type: 'Plot', purpose: 'Buy', locality: 'Sanganer', city: 'Jaipur', area: 630, price: 1603000, pricing: { ratePerGaj: 22900 }, plotOffer: { minGaj: 70, maxGaj: 100 }, dealer: { name: 'Listing Dealer', phone: '+919111111111', whatsapp: '+919222222222' } };
  const data = { properties: [property, { ...property, id: 'other', title: 'Another property', dealer: { name: 'Other Dealer', whatsapp: '+919333333333' } }], enquiries: [] };
  const emails = [];
  const { POST } = load('../routes/enquiries.ts', { '@shared/enquiry-request':requestTypes,'@shared/property-url':propertyUrls, '@shared/lead-attribution': load('../lib/lead-attribution.ts'), '@shared/readable-references': references, '@shared/site-settings': { readSiteSettings: async () => ({ whatsapp:'+919828325258' }) }, '@shared/store': { updateStore: async mutate => mutate(data) }, '@shared/property-enquiry-message': enquiryHelpers, '@shared/seo': { absoluteUrl: path => `https://gdhomes.com${path}` }, '@shared/enquiry-email': { sendEnquiryEmail: async enquiry => { emails.push(enquiry); return { status: emailStatus, recipient: 'office@example.com', ...(emailStatus === 'sent' ? { messageId: 'test-message' } : { errorCode: 'EAUTH' }) }; } } });
  return { data, emails, post: body => POST(new Request('http://localhost/api/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })) };
}
const valid = { name: 'Test Customer', email: 'customer@example.com', phone: '9999999999', message: 'Please share details.' };
test('request intent and preferred visit date persist privately; malformed requests cannot save or email',async()=>{
 const {data,emails,post}=api();
 const date=new Date(Date.now()+7*86400000).toISOString().slice(0,10);
 assert.equal((await post({...valid,propertyId:'vizata',requestKind:'site_visit',preferredDate:date})).status,201);
 assert.deepEqual(data.enquiries[0].request,{kind:'site_visit',preferredDate:date});
 for(const request of [{requestKind:'bad'},{requestKind:'callback',preferredDate:date},{requestKind:'site_visit',preferredDate:'2020-01-01'}])assert.equal((await post({...valid,enquiryType:'general',...request})).status,400);
 assert.equal(data.enquiries.length,1);assert.equal(emails.length,1);
});
test('duplicate enquiries and honeypots cannot create extra notifications',async()=>{
 const {data,emails,post}=api();
 assert.equal((await post({...valid,enquiryType:'general',website:'spam.example'})).status,400);
 assert.equal((await post({...valid,enquiryType:'general',attribution:{landingPath:'/guides/jaipur',conversionPath:'/properties/vizata',referrerHost:'google.com',email:'secret@example.com',utmCampaign:'campaign?email=secret@example.com'}})).status,201);
 assert.equal((await post({...valid,enquiryType:'general'})).status,409);
 assert.equal(data.enquiries.length,1);assert.equal(emails.length,1);
 assert.deepEqual(data.enquiries[0].attribution,{landingPath:'/guides/jaipur',conversionPath:'/properties/vizata',referrerHost:'google.com'});
});
test('a general enquiry saves without attaching it to an unrelated property', async () => {
  const { data, post } = api();
  assert.equal((await post({ ...valid, enquiryType: 'general' })).status, 201);
  assert.equal(data.enquiries[0].propertyId, null);
  assert.equal(data.enquiries[0].enquiryType, 'general');
});
test('property enquiries remain linked to exactly the requested listing', async () => {
  const { data, post } = api();
  assert.equal((await post({ ...valid, propertyId: 'vizata', enquiryType: 'property' })).status, 201);
  assert.equal(data.enquiries[0].propertyId, 'vizata');
  assert.equal(data.enquiries[0].enquiryType, 'property');
  assert.equal((await post({ ...valid, propertyId: 'deleted' })).status, 404);
  assert.equal(data.enquiries.length, 1);
});
test('missing property targets and malformed contacts cannot create enquiries', async () => {
  const { data, post } = api();
  for (const body of [null, [], valid, { ...valid, enquiryType: 'general', email: 'invalid' }, { ...valid, propertyId: '' }]) assert.equal((await post(body)).status, 400);
  assert.equal(data.enquiries.length, 0);
});

test('general enquiries save the selected purpose and preferred location', async () => {
  const { data, post } = api();
  for (const purpose of ['Buy', 'Sell', 'Rent']) {
    assert.equal((await post({ ...valid, enquiryType: 'general', purpose, location: '  Vaishali Nagar  ' })).status, 201);
    const saved = data.enquiries.at(-1);
    assert.equal(saved.purpose, purpose);
    assert.equal(saved.location, 'Vaishali Nagar');
    assert.equal(saved.propertyId, null);
  }
  assert.equal((await post({ ...valid, enquiryType: 'general', purpose: 'Buy', location: 'Kalwar Road' })).status, 201);
  assert.equal(data.enquiries.at(-1).location, 'Kalwar Road');
});

test('invalid dropdown values are rejected without creating enquiries', async () => {
  const { data, post } = api();
  for (const fields of [{ purpose: 'Invalid' }, { purpose: {} }, { location: '' }, { location: {} }, { location: 'x'.repeat(101) }]) {
    assert.equal((await post({ ...valid, enquiryType: 'general', ...fields })).status, 400);
  }
  assert.equal(data.enquiries.length, 0);
});

test('the dealer message uses the requested listing and server-owned details', async () => {
  const { data, post } = api();
  const response = await post({ ...valid, propertyId: 'vizata', title: 'Forged title', dealerPhone: '9000000000', whatsappUrl: 'https://example.com' });
  const body = await response.json();
  assert.equal(response.status, 201);
  const link = new URL(body.whatsappUrl);
  assert.equal(link.hostname, 'wa.me');
  assert.equal(link.pathname, '/919828325258');
  const message = link.searchParams.get('text');
  for (const detail of ['VIZATA ENCLAVE', 'Reference: vizata', 'Sanganer, Jaipur', '22,900', '/ gaj', '70-100 gaj', 'https://gdhomes.com/jaipur/sanganer/plots/vizata-enclave']) assert.ok(message.includes(detail), detail);
  for(const privateValue of [valid.name,valid.email,valid.phone,valid.message])assert.ok(!message.includes(privateValue));
  assert.ok(!message.includes('Forged title'));
  assert.ok(!message.includes('Another property'));
  assert.equal(data.enquiries[0].propertySnapshot.id, 'vizata');
  data.properties[0].title = 'Changed later';
  assert.equal(data.enquiries[0].propertySnapshot.title, 'VIZATA ENCLAVE');
});

test('each listing delivers to the company contact and rentals include the monthly price', async () => {
  const { data, post } = api();
  Object.assign(data.properties[1], { purpose: 'Rent', type: 'Apartment', price: 25000, area: 1250, pricing: undefined, plotOffer: undefined });
  const response = await post({ ...valid, propertyId: 'other' });
  const link = new URL((await response.json()).whatsappUrl);
  assert.equal(link.pathname, '/919828325258');
  const message = link.searchParams.get('text');
  assert.ok(message.includes('For rent'));
  assert.ok(message.includes('25,000 / month'));
  assert.ok(message.includes('https://gdhomes.com/jaipur/sanganer/flats/another-property'));
  assert.ok(!message.includes('VIZATA ENCLAVE'));
});

test('listings without public contact details use the company destination', async () => {
  const { data, post } = api();
  data.properties[0].dealer = undefined;
  const response = await post({ ...valid, propertyId: 'vizata' });
  assert.equal(response.status, 201);
  assert.equal(new URL((await response.json()).whatsappUrl).pathname, '/919828325258');
  assert.equal(data.enquiries.length, 1);
});

test('an empty message still requests the opened property price, availability and a callback', async () => {
  const { data, post } = api();
  const response = await post({ ...valid, propertyId: 'vizata', message: '   ' });
  assert.equal(response.status, 201);
  const message = new URL((await response.json()).whatsappUrl).searchParams.get('text');
  for (const text of ['VIZATA ENCLAVE', 'latest asking price', 'availability', 'complete property details', 'site-visit options']) assert.ok(message.includes(text), text);
  assert.ok(data.enquiries[0].message.includes('VIZATA ENCLAVE'));
  assert.ok(data.enquiries[0].message.includes('latest asking price'));
});

test('submitting emails the complete property enquiry and records delivery', async () => {
  const { data, post, emails } = api();
  const response = await post({ ...valid, propertyId: 'vizata', message: '' });
  assert.equal((await response.json()).emailStatus, 'sent');
  assert.equal(emails.length, 1);
  assert.equal(emails[0].propertySnapshot.title, 'VIZATA ENCLAVE');
  assert.equal(emails[0].email, valid.email);
  assert.equal(data.enquiries[0].emailDelivery.messageId, 'test-message');
  assert.match(data.enquiries[0].reference, /^GD-ENQ-\d{8}-\d{4,}$/);
});

test('emails show readable enquiry/property references and preserve internal IDs', async () => {
  const { data, post } = api();
  data.properties[0].reference = 'GD-PROP-000107';
  const response = await post({ ...valid, propertyId: 'vizata' });
  const body = await response.json();
  assert.match(body.enquiryReference, /^GD-ENQ-\d{8}-\d{4,}$/);
  assert.equal(data.enquiries[0].propertySnapshot.id, 'vizata');
  const { enquiryEmailContent } = load('../lib/enquiry-email.ts', { 'server-only': {}, nodemailer: { default: {} } });
  const content = enquiryEmailContent(data.enquiries[0]);
  assert.ok(content.text.includes(`Enquiry reference: ${body.enquiryReference}`));
  assert.ok(content.text.includes('Property reference: GD-PROP-000107'));
  assert.ok(content.subject.includes(body.enquiryReference));
  const again = await post({ ...valid, propertyId: 'vizata' });
  assert.notEqual((await again.json()).enquiryReference, body.enquiryReference);
});

test('SMTP failures keep the enquiry and report failure instead of claiming delivery', async () => {
  const { data, post } = api('failed');
  const response = await post({ ...valid, enquiryType: 'general', purpose: 'Rent', location: 'Sanganer' });
  assert.equal(response.status, 201);
  assert.equal((await response.json()).emailStatus, 'failed');
  assert.equal(data.enquiries.length, 1);
  assert.equal(data.enquiries[0].emailDelivery.status, 'failed');
});

test('email content escapes customer HTML and uses the office recipient with customer Reply-To', async () => {
  const previous = { ...process.env };
  Object.assign(process.env, { SMTP_USER: 'sender@example.com', SMTP_PASS: 'test app password', ENQUIRY_EMAIL_TO: 'office@example.com' });
  const messages = [];
  const { sendEnquiryEmail, enquiryEmailContent } = load('../lib/enquiry-email.ts', { 'server-only': {}, nodemailer: { default: { createTransport: () => ({ sendMail: async message => { messages.push(message); return { accepted: ['office@example.com'], rejected: [], messageId: 'smtp-test' }; } }) } } });
  const enquiry = { id: 'test', propertyId: null, enquiryType: 'general', purpose: 'Sell', location: 'Sanganer', name: '<script>alert(1)</script>', email: valid.email, phone: valid.phone, message: '<img src=x onerror=alert(1)>', createdAt: '2026-12-15T08:00:00Z' };
  try {
    const content = enquiryEmailContent(enquiry);
    assert.ok(!content.html.includes('<script>'));
    assert.ok(!content.html.includes('<img src=x'));
    assert.ok(content.text.includes('Looking to: Sell'));
    assert.ok(content.text.includes('Preferred Jaipur locality: Sanganer'));
    const result = await sendEnquiryEmail(enquiry);
    assert.equal(result.status, 'sent');
    assert.equal(messages[0].to, 'office@example.com');
    assert.equal(messages[0].from.address, 'sender@example.com');
    assert.equal(messages[0].replyTo.address, valid.email);
  } finally { process.env = previous; }
});

test('email authentication errors never expose secrets or raw server messages', async () => {
  const previous = { ...process.env };
  Object.assign(process.env, { SMTP_USER: 'sender@example.com', SMTP_PASS: 'private-test-secret', ENQUIRY_EMAIL_TO: 'office@example.com' });
  const { sendEnquiryEmail } = load('../lib/enquiry-email.ts', { 'server-only': {}, nodemailer: { default: { createTransport: () => ({ sendMail: async () => { throw Object.assign(new Error('private-test-secret'), { code: 'EAUTH' }); } }) } } });
  try {
    const result = await sendEnquiryEmail({ id: 'test', name: 'Customer', email: valid.email, phone: valid.phone, message: '', createdAt: '2026-12-15T08:00:00Z' });
    assert.equal(result.status, 'failed');
    assert.equal(result.errorCode, 'EAUTH');
    assert.ok(!JSON.stringify(result).includes('private-test-secret'));
  } finally { process.env = previous; }
});

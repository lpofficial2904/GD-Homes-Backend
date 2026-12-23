import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createAdminRouter } from '../src/admin-router.ts';
import { hashPassword, verifyPassword, createSessionManager, sessionLifetime } from '../src/admin-auth.ts';
import { parseAdminProperty } from '../src/admin-property.ts';

const password = 'Only-for-automated-tests-2026';
const sample = { id: 'seed', reference: 'GD-PROP-000101', title: 'Test Jaipur Residence', city: 'Jaipur', locality: 'Mansarovar', purpose: 'Buy', type: 'Apartment', price: 8500000, beds: 3, baths: 2, area: 1800, image: '/images/properties/living.jpg', description: 'A spacious residential home with excellent light and neighbourhood connectivity.', featured: true };
async function fixture(run) {
  let credential = { username: 'admin', passwordHash: hashPassword(password), updatedAt: new Date().toISOString() };
  const data = { properties: [structuredClone(sample)], enquiries: [{ id: 'enquiry', reference: 'GD-ENQ-20261216-0001', propertyId: 'seed', propertySnapshot: { id: 'seed', reference: 'GD-PROP-000101', title: sample.title, location: 'Mansarovar, Jaipur', purpose: 'Buy', type: 'Apartment', price: 'INR 85 Lac', area: '1800 sq.ft', url: 'https://example.com/properties/seed' }, name: '=Formula Customer', email: 'customer@example.com', phone: '+919999999999', message: 'Please call me.', createdAt: new Date().toISOString(), emailDelivery: { status: 'failed' } }], listingContacts: {} };
  const mail = [];
  const app = express(); app.use('/api/admin', createAdminRouter((_req, res) => res.json({ urls: [] }), { readStore: async () => structuredClone(data), updateStore: async mutate => mutate(data), readCredential: async () => credential, saveCredential: async value => { credential = value; }, sendEnquiryEmail: async value => { mail.push(value); return { status: 'sent', attemptedAt: new Date().toISOString() }; } }));
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`; let cookie = '';
  const request = async (path, method = 'GET', body, extraHeaders = {}) => { const res = await fetch(origin + '/api/admin' + path, { method, headers: { Origin: 'http://localhost:3002', 'X-Admin-Request': '1', 'Content-Type': 'application/json', Cookie: cookie, ...extraHeaders }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }); if (res.headers.get('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0]; return res; };
  const login = () => request('/login', 'POST', { username: 'admin', password });
  try { await run({ request, login, data, mail, resetPassword: value => { credential = { ...credential, passwordHash: hashPassword(value) }; } }); } finally { await new Promise(resolve => server.close(resolve)); }
}
test('password hashes are salted and sessions expire, revoke and invalidate with credential changes', () => {
  const hash = hashPassword(password); assert.notEqual(hash, hashPassword(password)); assert.ok(verifyPassword(password, hash)); assert.equal(verifyPassword('wrong', hash), false); assert.equal(verifyPassword(password, 'invalid'), false);
  let time = 1; const sessions = createSessionManager(() => time), token = sessions.create('admin', hash); assert.equal(sessions.get(token, hash).username, 'admin'); assert.equal(sessions.get(token, 'changed'), null); time += sessionLifetime; assert.equal(sessions.get(token, hash), null); const second = sessions.create('admin', hash); sessions.remove(second); assert.equal(sessions.get(second, hash), null);
});
test('private admin data and mutations require a session and a trusted origin', async () => fixture(async ({ request, login }) => {
  for (const path of ['/data', '/session', '/settings', '/seo', '/enquiries.csv']) assert.equal((await request(path)).status, 401);
  assert.equal((await request('/login', 'POST', { username: 'admin', password }, { Origin: 'https://untrusted.example' })).status, 403);
  assert.equal((await request('/login', 'POST', { username: 'admin', password }, { 'X-Admin-Request': '' })).status, 403);
  const response = await login(); assert.equal(response.status, 200); assert.match(response.headers.get('set-cookie'), /HttpOnly/i); assert.match(response.headers.get('set-cookie'), /SameSite=Strict/i);
  assert.equal((await request('/data')).status, 200); await request('/logout', 'POST'); assert.equal((await request('/data')).status, 401);
}));

test('property SEO overrides validate image/indexing inputs and retain them across older editor saves',()=>{
 const property=parseAdminProperty({property:{...sample,seo:{title:'Jaipur home',description:'Supplied property details for this Jaipur listing.',noindex:true,socialImage:'https://gdhomes.in/images/home.jpg'}}}).property;
 assert.equal(property.seo.noindex,true);assert.equal(property.seo.socialImage,'https://gdhomes.in/images/home.jpg');
 const updated=parseAdminProperty({property:{...property,seo:{title:'Edited title',description:''}}},property).property;
 assert.equal(updated.seo.noindex,true);assert.equal(updated.seo.socialImage,property.seo.socialImage);
 assert.throws(()=>parseAdminProperty({property:{...sample,seo:{title:'',description:'',noindex:'false'}}}));
 assert.throws(()=>parseAdminProperty({property:{...sample,seo:{title:'',description:'',socialImage:'javascript:alert(1)'}}}));
});
test('sign-in attempts are limited without a default or bypass password', async () => fixture(async ({ request, login }) => {
  for (let i = 0; i < 5; i++) assert.equal((await request('/login', 'POST', { username: 'admin', password: 'wrong' })).status, 401);
  assert.equal((await login()).status, 429);
}));
test('admin property creation/edit/delete retains references and existing enquiry snapshots', async () => fixture(async ({ request, login, data }) => {
  await login();
  const body = { property: { ...sample, status: 'draft' }, contact: { name: 'Advertiser', phone: '9999999999', email: 'owner@example.com' } };
  const response = await request('/properties', 'POST', body); assert.equal(response.status, 201); const created = await response.json(); assert.equal(created.reference, 'GD-PROP-000102'); assert.equal(created.status, 'draft');
  const changed = await request(`/properties/${created.id}`, 'PUT', { ...body, property: { ...created, id: 'forged', reference: 'forged', title: 'Updated Jaipur Residence', status: 'published' } }); const saved = await changed.json(); assert.equal(saved.id, created.id); assert.equal(saved.reference, created.reference); assert.equal(saved.status, 'published');
  assert.equal((await request('/properties/seed', 'DELETE')).status, 200); assert.equal(data.deletedProperties[0].reference, sample.reference); assert.equal(data.enquiries[0].propertySnapshot.title, sample.title);
  await request(`/properties/${created.id}`, 'DELETE'); const next = await (await request('/properties', 'POST', body)).json(); assert.equal(next.reference, 'GD-PROP-000103');
  assert.equal((await request('/properties/missing', 'PUT', body)).status, 404);
}));
test('per-gaj pricing is calculated by the backend and unsafe or invalid input is rejected', () => {
  const result = parseAdminProperty({ property: { ...sample, type: 'Plot', pricing: { basis: 'per-gaj', ratePerGaj: 37900 }, plotOffer: { minGaj: 90, maxGaj: 100, layoutUrl: '', note: '' } } }); assert.equal(result.property.price, 3411000); assert.equal(result.property.area, 810);
  for (const changes of [{ image: 'javascript:alert(1)' }, { city: 'Delhi' }, { price: -1 }, { purpose: 'wrong' }, { latitude: 200, longitude: 40 }, { brochure: { url: '/../../.env' } }]) assert.throws(() => parseAdminProperty({ property: { ...sample, ...changes } }));
  const original = { ...sample, projectResources: { developer: 'Developer', status: 'Active', approval: 'Seller declared', finance: '80% subject to lender', links: [{ label: 'Video', url: 'https://example.com/video' }] } };
  assert.equal(parseAdminProperty({ property: original }, sample).property.projectResources.finance, original.projectResources.finance);
});
test('enquiry follow-up and explicit email resend preserve property association; CSV neutralises formulas', async () => fixture(async ({ request, login, data, mail }) => {
  await login(); assert.equal((await request('/enquiries/enquiry', 'PATCH', { status: 'site_visit', notes: 'Visit requested' })).status, 200); assert.equal(data.enquiries[0].status, 'site_visit'); assert.equal(data.enquiries[0].propertyId, 'seed');
  assert.equal((await request('/enquiries/enquiry', 'PATCH', { status: 'bad', notes: '' })).status, 400);
  const csv = await (await request('/enquiries.csv')).text(); assert.ok(csv.includes("'=Formula Customer")); assert.ok(csv.includes(sample.title));
  assert.equal(mail.length, 0); assert.equal((await request('/enquiries/enquiry/resend', 'POST')).status, 200); assert.equal(mail.length, 1); assert.equal(mail[0].propertySnapshot.id, 'seed'); assert.equal((await request('/enquiries/enquiry/resend', 'POST')).status, 429);
}));

test('password changes reject weak input and invalidate other sessions without exposing credentials', async () => fixture(async ({ request, login }) => {
  await login();
  assert.equal((await request('/password', 'POST', { currentPassword: 'wrong', newPassword: 'New-strong-password-2026' })).status, 400);
  assert.equal((await request('/password', 'POST', { currentPassword: password, newPassword: 'weak' })).status, 400);
  const response = await request('/password', 'POST', { currentPassword: password, newPassword: 'New-strong-password-2026' });
  assert.equal(response.status, 200); assert.equal((await request('/session')).status, 200);
  const settings = await (await request('/settings')).json(); assert.equal('passwordHash' in settings, false); assert.equal('SMTP_PASS' in settings, false);
  await request('/logout', 'POST'); assert.equal((await login()).status, 401);
  assert.equal((await request('/login', 'POST', { username: 'admin', password: 'New-strong-password-2026' })).status, 200);
}));

 test('an operator password reset clears previous lockouts without weakening the current credential limit', async () => fixture(async ({ request, login, resetPassword }) => {
  for (let i = 0; i < 5; i++) await request('/login', 'POST', { username: 'admin', password: 'wrong' });
  const locked = await login(); assert.equal(locked.status, 429); const payload = await locked.json(); assert.ok(payload.retryAfterSeconds > 0 && payload.retryAfterSeconds <= 900);
  resetPassword('Operator-reset-test-2026');
  assert.equal((await request('/login', 'POST', { username: 'admin', password: 'Operator-reset-test-2026' })).status, 200);
 }));

test('bulk publication and featured updates are atomic and preserve contacts and enquiry snapshots', async () => fixture(async ({ request, login, data }) => {
  assert.equal((await request('/properties', 'PATCH', { ids: ['seed'], status: 'draft' })).status, 401);
  await login();
  data.properties.push({ ...sample, id: 'second', reference: 'GD-PROP-000102' });
  data.listingContacts.seed = { name: 'Private owner', email: 'owner@example.com', phone: '9999999999' };
  const result = await request('/properties', 'PATCH', { ids: ['seed', 'second'], status: 'draft', featured: false });
  assert.equal(result.status, 200); assert.equal((await result.json()).updated, 2);
  assert.ok(data.properties.every(property => property.status === 'draft' && !property.featured && property.updatedAt));
  assert.equal(data.listingContacts.seed.email, 'owner@example.com');
  assert.equal(data.enquiries[0].propertySnapshot.title, sample.title);
  assert.equal((await request('/properties', 'PATCH', { ids: ['seed', 'missing'], status: 'published' })).status, 404);
  assert.equal(data.properties[0].status, 'draft');
  assert.equal((await request('/properties', 'PATCH', { ids: ['seed'], status: 'published' })).status, 200);
  assert.equal(data.properties[0].status, 'published');
  for (const payload of [{ ids: [], status: 'draft' }, { ids: ['seed'], status: 'invalid' }, { ids: ['seed'], featured: 'yes' }, { ids: ['seed'], price: 1 }, { ids: Array(101).fill('seed'), featured: true }]) assert.equal((await request('/properties', 'PATCH', payload)).status, 400);
}));

test('admin customization survives create/edit and supports clearing without changing identity or enquiries', async () => fixture(async ({ request, login, data }) => {
  await login();
  const presentation = { eyebrow: 'Explore this township', cardAction: 'View available plots', cardBadge: '', overviewHeading: 'A thoughtfully planned address.', descriptionHeading: 'The project story', resourcesHeading: '', specificationsHeading: '', brochureHeading: '', hiddenSections: ['nearby', 'brochure'], facts: [{ label: 'Offer valid until', value: '31 December 2026' }], sections: [{ title: 'Payment plan', body: 'Contact GD Homes for current terms.\nAsk about available plot options.' }] };
  const seo = { title: 'Jaipur plot project', description: 'Explore this project with GD Homes.' };
  const created = await (await request('/properties', 'POST', { property: { ...sample, presentation, seo }, contact: {} })).json();
  assert.deepEqual(created.presentation, presentation); assert.deepEqual(created.seo, seo);
  const updated = await (await request(`/properties/${created.id}`, 'PUT', { property: { ...created, presentation: { ...presentation, sections: [] }, seo: { title: '', description: '' } }, contact: {} })).json();
  assert.equal(updated.id, created.id); assert.equal(updated.reference, created.reference);
  assert.deepEqual(updated.presentation.sections, []); assert.equal(updated.seo.title, '');
  assert.equal(data.enquiries[0].propertySnapshot.title, sample.title);
  assert.equal((await (await request('/settings')).json()).propertyCustomizationVersion, 1);
}));
test('customization validation rejects unknown sections, incomplete rows and oversized content', () => {
  for (const presentation of [{ hiddenSections: ['contact'] }, { facts: [{ label: 'Missing value' }] }, { sections: [{ title: 'A title', body: '' }] }, { sections: [{ title: 'A title', body: 'x'.repeat(5001) }] }, { facts: Array(17).fill({ label: 'A', value: 'B' }) }, 'invalid']) assert.throws(() => parseAdminProperty({ property: { ...sample, presentation } }));
  assert.throws(() => parseAdminProperty({ property: { ...sample, seo: { title: 'x'.repeat(101) } } }));
});

test('property and contact CSV exports remain separate and respect current filters', async () => fixture(async ({ request, login, data }) => {
  assert.equal((await request('/enquiries.csv?category=contact')).status, 401);
  await login();
  data.enquiries.push({ id: 'contact-only', reference: 'GD-ENQ-CONTACT', propertyId: null, enquiryType: 'general', name: 'CONTACT-ONLY-CUSTOMER', email: 'contact@example.com', phone: '9999999999', message: 'Buying in Narayan Vihar', location: 'Narayan Vihar', purpose: 'Buy', createdAt: new Date().toISOString(), status: 'new' });
  const propertyResponse = await request('/enquiries.csv?category=property');
  const propertyCsv = await propertyResponse.text();
  assert.match(propertyResponse.headers.get('content-disposition'), /property-enquiries.csv/);
  assert.ok(propertyCsv.includes(sample.title));
  assert.ok(!propertyCsv.includes('CONTACT-ONLY-CUSTOMER'));
  const contactResponse = await request('/enquiries.csv?category=contact&status=new&query=Narayan');
  const contactCsv = await contactResponse.text();
  assert.match(contactResponse.headers.get('content-disposition'), /contact-enquiries.csv/);
  assert.ok(contactCsv.includes('CONTACT-ONLY-CUSTOMER'));
  assert.ok(!contactCsv.includes(sample.title));
  const filtered = await (await request('/enquiries.csv?category=contact&status=closed')).text();
  assert.ok(!filtered.includes('CONTACT-ONLY-CUSTOMER'));
  assert.equal((await request('/enquiries.csv?category=invalid')).status, 400);
}));

test('property keyword overrides validate and survive an older editor save',()=>{
 const property=parseAdminProperty({property:{...sample,seo:{title:'',description:'',primaryKeyword:'plots on Diggi Road',secondaryKeywords:[' plot in Jaipur ','plot in Jaipur'],semanticKeywords:['gaj area']}}}).property;
 assert.equal(property.seo.primaryKeyword,'plots on Diggi Road');
 assert.deepEqual(property.seo.secondaryKeywords,['plot in Jaipur']);
 const saved=parseAdminProperty({property:{...property,seo:{title:'Updated',description:''}}},property).property;
 assert.equal(saved.seo.primaryKeyword,property.seo.primaryKeyword);
 assert.deepEqual(saved.seo.secondaryKeywords,property.seo.secondaryKeywords);
 assert.deepEqual(saved.seo.semanticKeywords,['gaj area']);
 for(const override of [{primaryKeyword:12},{secondaryKeywords:Array(11).fill('plot')},{semanticKeywords:['x'.repeat(121)]}])assert.throws(()=>parseAdminProperty({property:{...sample,seo:{title:'',description:'',...override}}}));
});

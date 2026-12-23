import {safeValidationError} from '../lib/safe-error.ts';
import {assignPropertyRoutes,changePropertySlug} from '../lib/property-url.ts';
import { storageMode } from '../lib/storage-config.ts';
import { absoluteUrl } from '../lib/seo.ts';
import { readSeoConfiguration, saveSeoConfiguration, seoChangeHistory } from '../lib/seo-store.ts';
import { seoDashboard } from '../lib/seo-dashboard.ts';
import { readSiteSettings, saveSiteSettings, validateSiteSettings } from '../lib/site-settings.ts';
import { enquiryCategory, filterEnquiries } from '../lib/enquiry-category.ts';
﻿import express, { type RequestHandler } from 'express';
import { readStore, updateStore } from '../lib/store.ts';
import { nextPropertyReference } from '../lib/readable-references.ts';
import { sendEnquiryEmail } from '../lib/enquiry-email.ts';
import { createSessionManager, readCredential, saveCredential, hashPassword, verifyPassword, sessionLifetime } from './admin-auth.ts';
import { parseAdminProperty } from './admin-property.ts';

export function createAdminRouter(mediaHandler: RequestHandler, dependencies = { readStore, updateStore, readCredential, saveCredential, sendEnquiryEmail }, settingsDependencies = { readSiteSettings, saveSiteSettings }, onWebsiteChanged = () => {}) {
  const router = express.Router(), sessions = createSessionManager();
  const attempts = new Map<string, { count: number; until: number; credentialVersion: string }>();
  const cookieName = 'gd_admin_session';
  const cookieOptions = { httpOnly: true, sameSite: 'strict' as const, secure: process.env.NODE_ENV === 'production', path: '/api/admin', maxAge: sessionLifetime };
  const token = (cookie = '') => cookie.split(';').map(x => x.trim()).find(x => x.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1) || '';
  router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  router.use((req, res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const allowed = (process.env.ADMIN_ORIGIN || 'http://localhost:3002,http://127.0.0.1:3002').split(',').map(x => x.trim());
      if (req.headers['x-admin-request'] !== '1' || !allowed.includes(req.headers.origin || '')) { res.status(403).json({ error: 'Admin request origin is not allowed.' }); return; }
    }
    next();
  });
  router.use(express.json({ limit: '1mb' }));
  router.post('/login', async (req, res) => {
    const ip = req.ip || 'local', now = Date.now();
    for (const [key, value] of attempts) if (value.until <= now) attempts.delete(key);
    const credential = await dependencies.readCredential();
    if (!credential) { res.status(503).json({ error: 'Run npm run admin:setup in backend to create your admin login.' }); return; }
    // A password reset performed by the server operator also clears old lockouts.
    // The public login endpoint cannot change this credential version.
    const recorded = attempts.get(ip);
    const previous = recorded?.credentialVersion === credential.passwordHash ? recorded : undefined;
    if (recorded && !previous) attempts.delete(ip);
    if (previous && previous.count >= 5) {
      const retryAfterSeconds = Math.ceil((previous.until - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait before trying again.', retryAfterSeconds }); return;
    }
    const { username, password } = req.body || {};
    // Always check the password to avoid exposing whether a username exists.
    const valid = typeof password === 'string' && verifyPassword(password, credential.passwordHash);
    if (username !== credential.username || !valid) { attempts.set(ip, { count: (previous?.count || 0) + 1, until: previous?.until || now + 15 * 60 * 1000, credentialVersion: credential.passwordHash }); res.status(401).json({ error: 'Username or password is incorrect.' }); return; }
    attempts.delete(ip);
    res.cookie(cookieName, sessions.create(credential.username, credential.passwordHash), cookieOptions);
    res.json({ username: credential.username });
  });
  router.use(async (req, res, next) => {
    const credential = await dependencies.readCredential();
    if (!credential || !sessions.get(token(req.headers.cookie), credential.passwordHash)) { res.status(401).json({ error: 'Please sign in to continue.' }); return; }
    res.locals.username = credential.username; next();
  });
  router.get('/session', (_req, res) => res.json({ username: res.locals.username }));
  router.get('/seo',async(_req,res)=>{try{const config=await readSeoConfiguration();res.json({config,report:seoDashboard(await dependencies.readStore(),config),history:await seoChangeHistory()});}catch{res.status(503).json({error:'SEO workspace is temporarily unavailable.'});}});
  router.put('/seo',async(req,res)=>{try{const config=await saveSeoConfiguration(req.body,res.locals.username);onWebsiteChanged();res.json({config,report:seoDashboard(await dependencies.readStore(),config),history:await seoChangeHistory()});}catch(error){res.status(400).json({error:safeValidationError(error,'SEO configuration could not be saved.')});}});
  router.get('/site-settings', async (_req, res) => {
    try { res.json(await settingsDependencies.readSiteSettings()); } catch { res.status(503).json({ error: 'Website settings could not be loaded.' }); }
  });
  router.put('/site-settings', async (req, res) => {
    try { if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) throw new Error('Submit valid website settings.'); validateSiteSettings({ ...await settingsDependencies.readSiteSettings(), ...req.body }); }
    catch (error) { res.status(400).json({ error: safeValidationError(error,'Invalid settings.') }); return; }
    try { const saved=await settingsDependencies.saveSiteSettings(req.body);onWebsiteChanged();res.json(saved); }
    catch { res.status(503).json({ error: 'Settings were not saved. Please retry.' }); }
  });
  router.post('/logout', (req, res) => { sessions.remove(token(req.headers.cookie)); res.clearCookie(cookieName, { ...cookieOptions, maxAge: undefined }); res.json({ success: true }); });
  router.post('/password', async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    const credential = await dependencies.readCredential();
    if (!credential || typeof currentPassword !== 'string' || !verifyPassword(currentPassword, credential.passwordHash)) { res.status(400).json({ error: 'Current password is incorrect.' }); return; }
    if (typeof newPassword !== 'string' || newPassword.length < 12 || newPassword.length > 128 || newPassword === currentPassword) { res.status(400).json({ error: 'Choose a different password with 12–128 characters.' }); return; }
    const changed = { ...credential, passwordHash: hashPassword(newPassword), updatedAt: new Date().toISOString() };
    await dependencies.saveCredential(changed); sessions.clear();
    res.cookie(cookieName, sessions.create(changed.username, changed.passwordHash), cookieOptions); res.json({ success: true });
  });
  router.get('/data', async (_req, res) => {
    const data = await dependencies.readStore();
    res.json({ properties: data.properties, enquiries: [...data.enquiries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), listingContacts: data.listingContacts || {} });
  });
  router.patch('/properties', async (req, res) => {
    const { ids, status, featured } = req.body || {};
    if (!Array.isArray(ids) || !ids.length || ids.length > 100 || ids.some(id => typeof id !== 'string' || !id.length)
      || (status !== undefined && !['published', 'draft', 'archived'].includes(status))
      || (featured !== undefined && typeof featured !== 'boolean') || (status === undefined && featured === undefined)) {
      res.status(400).json({ error: 'Choose up to 100 properties and a valid publication or featured status.' }); return;
    }
    const selected = new Set<string>(ids);
    const result = await dependencies.updateStore(data => {
      const properties = data.properties.filter(property => selected.has(property.id));
      if (properties.length !== selected.size) return null;
      const updatedAt = new Date().toISOString();
      properties.forEach(property => { if (status !== undefined) property.status = status; if (featured !== undefined) property.featured = featured; property.updatedAt = updatedAt; });
      return properties;
    });
    if(result)onWebsiteChanged();
    res.status(result ? 200 : 404).json(result ? { properties: result, updated: result.length } : { error: 'Some selected properties no longer exist. Refresh and select them again.' });
  });
  router.post('/properties', async (req, res) => {
    try {
      const parsed = parseAdminProperty(req.body);
      await dependencies.updateStore(data => { parsed.property.reference = nextPropertyReference([...data.properties, ...(data.deletedProperties || [])]); assignPropertyRoutes([...data.properties,parsed.property]); if(req.body.property?.urlSlug)changePropertySlug(parsed.property,String(req.body.property.urlSlug),data.properties);data.properties.unshift(parsed.property); data.listingContacts ??= {}; data.listingContacts[parsed.property.id] = parsed.contact; });
      onWebsiteChanged();res.status(201).json(parsed.property);
    } catch (error) { res.status(400).json({ error: safeValidationError(error,'Property could not be saved.') }); }
  });
  router.put('/properties/:id', async (req, res) => {
    try {
      const result = await dependencies.updateStore(data => {
        const index = data.properties.findIndex(p => p.id === req.params.id); if (index < 0) return null;
        const parsed = parseAdminProperty(req.body, data.properties[index]); parsed.property.route=data.properties[index].route;assignPropertyRoutes(data.properties);parsed.property.route=data.properties[index].route;if(req.body.property?.urlSlug!==undefined)changePropertySlug(parsed.property,String(req.body.property.urlSlug),data.properties);data.properties[index] = parsed.property;
        data.listingContacts ??= {}; data.listingContacts[parsed.property.id] = parsed.contact; return parsed.property;
      });
      if(result)onWebsiteChanged();res.status(result ? 200 : 404).json(result || { error: 'Property not found.' });
    } catch (error) { res.status(400).json({ error: safeValidationError(error,'Property could not be saved.') }); }
  });
  router.delete('/properties/:id', async (req, res) => {
    const removed = await dependencies.updateStore(data => { const property = data.properties.find(p => p.id === req.params.id); if (!property) return false;
      data.deletedProperties ??= []; data.deletedProperties.push({ id: property.id, reference: property.reference });
      data.properties = data.properties.filter(p => p.id !== property.id); if (data.listingContacts) delete data.listingContacts[property.id]; return true; });
    if(removed)onWebsiteChanged();res.status(removed ? 200 : 404).json(removed ? { success: true } : { error: 'Property not found.' });
  });
  router.patch('/enquiries/:id', async (req, res) => {
    const { status, notes } = req.body || {};
    if (!['new', 'contacted', 'site_visit', 'closed'].includes(status) || typeof notes !== 'string' || notes.length > 5000) { res.status(400).json({ error: 'Choose a valid status and notes up to 5,000 characters.' }); return; }
    const result = await dependencies.updateStore(data => { const enquiry = data.enquiries.find(e => e.id === req.params.id); if (!enquiry) return null; Object.assign(enquiry, { status, notes: notes.trim(), updatedAt: new Date().toISOString() }); return enquiry; });
    res.status(result ? 200 : 404).json(result || { error: 'Enquiry not found.' });
  });
  const sending = new Set<string>();
  router.post('/enquiries/:id/resend', async (req, res) => {
    const enquiry = (await dependencies.readStore()).enquiries.find(e => e.id === req.params.id);
    if (!enquiry) { res.status(404).json({ error: 'Enquiry not found.' }); return; }
    if (sending.has(enquiry.id) || (enquiry.emailDelivery?.attemptedAt && Date.now() - Date.parse(enquiry.emailDelivery.attemptedAt) < 60000)) { res.status(429).json({ error: 'Wait one minute between delivery attempts.' }); return; }
    sending.add(enquiry.id);
    try { const delivery = await dependencies.sendEnquiryEmail(enquiry); await dependencies.updateStore(data => { const saved = data.enquiries.find(e => e.id === enquiry.id); if (saved) saved.emailDelivery = delivery; }); res.json(delivery); }
    finally { sending.delete(enquiry.id); }
  });
  router.get('/enquiries.csv', async (req, res) => {
    const category = req.query.category;
    if (category !== undefined && category !== 'property' && category !== 'contact') { res.status(400).json({ error: 'Choose property or contact enquiries.' }); return; }
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    if (!['all', 'new', 'contacted', 'site_visit', 'closed', 'mail_failed'].includes(status)) { res.status(400).json({ error: 'Choose a valid enquiry status.' }); return; }
    const query = typeof req.query.query === 'string' ? req.query.query.slice(0, 300) : '';
    const data = await dependencies.readStore();
    const cell = (value: unknown) => { const s = String(value ?? ''); return `"${(/^[\s]*[=+@-]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
    const selected = filterEnquiries(data.enquiries, { category, status, query });
    const rows = [['Category', 'Reference', 'Received', 'Name', 'Email', 'Phone', 'Property', 'Property reference', 'Purpose', 'Location', 'Message', 'Status', 'Notes', 'Email delivery'], ...selected.map(e => [enquiryCategory(e) === 'property' ? 'Property enquiry' : 'Contact enquiry', e.reference, e.createdAt, e.name, e.email, e.phone, e.propertySnapshot?.title, e.propertySnapshot?.reference, e.purpose || e.propertySnapshot?.purpose, e.location || e.propertySnapshot?.location, e.message, e.status || 'new', e.notes, e.emailDelivery?.status])];
    res.setHeader('Content-Disposition', `attachment; filename="gd-homes-${category || 'all'}-enquiries.csv"`); res.type('text/csv').send('\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n'));
  });
  router.get('/settings', (_req, res) => res.json({ storageMode: storageMode(), database: storageMode() === 'mongodb' ? process.env.MONGODB_DB || 'gdhomes' : '', propertyCustomizationVersion: 1, username: res.locals.username, emailConfigured: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS && process.env.ENQUIRY_EMAIL_TO), enquiryRecipient: process.env.ENQUIRY_EMAIL_TO || '', publicWebsite: absoluteUrl('/')?.replace(/\/$/, '') || 'https://gdhomes.in' }));
  router.post('/media', express.raw({ type: () => true, limit: '65mb' }), mediaHandler);
  router.use((_req, res) => res.status(404).json({ error: 'Admin endpoint not found.' }));
  return router;
}

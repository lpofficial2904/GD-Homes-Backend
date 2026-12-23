import { readSiteSettings } from '../lib/site-settings.ts';
import {configureApiSecurity} from './api-security.ts';
import {publicPropertyBySlug} from '../lib/property-slug-api.ts';
import { createSettingsHub } from '../lib/settings-live.ts';
import { readSeoConfiguration } from '../lib/seo-store.ts';
import { readPublicProperties } from '../lib/public-catalogue.ts';
import type { Property } from '../lib/properties.ts';
import { createCatalogueHub } from '../lib/catalogue-live.ts';
import { readStore } from '../lib/store.ts';
import express, { type Request as ExpressRequest, type Response as ExpressResponse } from 'express';
import * as properties from '../routes/properties.ts';
import * as enquiries from '../routes/enquiries.ts';
import * as location from '../routes/location.ts';
import * as media from '../routes/property-media.ts';
import * as mediaFile from '../routes/property-media-file.ts';
import { createAdminRouter } from './admin-router.ts';

type Handler = (request: Request, context: { params: Promise<{ name: string }> }) => Promise<Response>;
export function adapt(handler: Handler) {
  return async (request: ExpressRequest, response: ExpressResponse) => {
    try {
      const headers = new Headers();
      for (const [name, value] of Object.entries(request.headers)) {
        if (typeof value === 'string') headers.set(name, value);
        else if (value) value.forEach(item => headers.append(name, item));
      }
      const origin = process.env.PUBLIC_SITE_URL || `http://127.0.0.1:${process.env.PORT || 4000}`;
      const input = new Request(new URL(request.originalUrl, origin), { method: request.method, headers, ...(!['GET', 'HEAD'].includes(request.method) && request.body?.length ? { body: new Uint8Array(request.body) } : {}) });
      const result = await handler(input, { params: Promise.resolve({ name: String(request.params.name || '') }) });
      response.status(result.status);
      result.headers.forEach((value, name) => response.setHeader(name, value));
      response.send(Buffer.from(await result.arrayBuffer()));
    } catch { response.status(500).json({ error: 'The request could not be completed. Please retry.' }); }
  };
}

export function createApp(options: { readCatalogue?: () => Promise<Property[]>; readPublicConfiguration?: () => Promise<unknown> } = {}) {
  const app = express();
  app.disable('x-powered-by');
  configureApiSecurity(app);
  app.use((_request, response, next) => { response.setHeader('X-Content-Type-Options', 'nosniff'); response.setHeader('X-Robots-Tag', 'noindex, nofollow'); next(); });
  const catalogue = createCatalogueHub(options.readCatalogue || readPublicProperties);
  const settings = createSettingsHub(options.readPublicConfiguration || (async()=>({settings:await readSiteSettings(),seo:await readSeoConfiguration()})));
  app.get('/api/catalogue-revision', async (_request, response) => {
    try { response.setHeader('Cache-Control', 'no-store'); const [revision,configuration]=await Promise.all([catalogue.check(),settings.check().catch(()=>undefined)]);response.json({revision,...(configuration?{settingsRevision:configuration}:{})}); }
    catch { response.status(503).json({ error: 'Catalogue updates are temporarily unavailable.' }); }
  });
  app.get('/api/catalogue-events', (_request, response) => {
    response.setHeader('Content-Type', 'text/event-stream');
    response.setHeader('Cache-Control', 'no-cache, no-transform');
    response.setHeader('Connection', 'keep-alive');
    response.setHeader('X-Accel-Buffering', 'no');
    response.flushHeaders();
    response.write('retry: 3000\n\n');
    const unsubscribe = catalogue.subscribe(revision => {
      if (!response.destroyed) response.write('event: catalogue\ndata: ' + JSON.stringify({ revision }) + '\n\n');
    });
    const unsubscribeSettings = settings.subscribe(revision => {
      if (!response.destroyed) response.write('event: settings\ndata: ' + JSON.stringify({ revision }) + '\n\n');
    });
    const heartbeat = setInterval(() => { if (!response.destroyed) response.write(': heartbeat\n\n'); }, 20000);
    heartbeat.unref?.();
    response.on('close', () => { clearInterval(heartbeat); unsubscribe(); unsubscribeSettings(); });
  });
  app.get('/api/site-settings', async (_request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    try { response.json(await readSiteSettings()); } catch { response.status(503).json({ error: 'Website settings are temporarily unavailable.' }); }
  });
  app.get('/api/seo-config',async(_req,res)=>{res.setHeader('Cache-Control','no-store');try{const config=await readSeoConfiguration();res.json({...config,articles:config.articles.filter(article=>article.status==='published'),locations:config.locations.filter(location=>location.approved)});}catch{res.status(503).json({error:'Public SEO content is temporarily unavailable.'});}});
  app.get('/api/seo-redirects',async(_req,res)=>{res.setHeader('Cache-Control','no-store');try{res.json((await readSeoConfiguration()).redirects);}catch{res.status(503).json({error:'Redirect configuration is unavailable.'});}});
  app.get('/api/health', (_request, response) => response.json({ status: 'ok', service: 'gd-homes-backend' }));
  app.use('/api/admin', createAdminRouter(adapt(media.POST), undefined, undefined, () => { void catalogue.check().catch(()=>{}); void settings.check().catch(()=>{}); }));
  app.use('/api/property-media', express.raw({ type: () => true, limit: '65mb' }));
  app.use(express.raw({ type: () => true, limit: '1mb' }));
  app.get('/api/properties', adapt(properties.GET));
  app.get('/api/properties/by-slug/:city/:area/:type/:slug',async(req,res)=>{try{const result=await publicPropertyBySlug([req.params.city,req.params.area,req.params.type,req.params.slug]);res.status(result.status).json(result);}catch{res.status(503).json({error:'Property lookup is temporarily unavailable.'});}});
  app.post('/api/properties', adapt(properties.POST));
  app.post('/api/enquiries', adapt(enquiries.POST));
  app.post('/api/location', adapt(location.POST));
  app.post('/api/property-media', adapt(media.POST));
  app.get('/api/property-media/:name', adapt(mediaFile.GET));
  app.use((_request, response) => response.status(404).json({ error: 'API endpoint not found.' }));
  app.use((error: { type?: string }, _request: ExpressRequest, response: ExpressResponse, _next: express.NextFunction) => response.status(error.type === 'entity.too.large' ? 413 : 400).json({ error: error.type === 'entity.too.large' ? 'Upload is too large.' : 'Invalid request body.' }));
  return app;
}

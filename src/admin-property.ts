import { parsePropertyPresentation } from '../lib/property-presentation.ts';
import { applyCompanyContact } from '../lib/company-contact.ts';
﻿import type { Property } from '../lib/properties.ts';
import { listingFields, canToggleListingField, type ListingContact } from '../lib/listing-fields.ts';
import { isJaipurCity } from '../lib/service-area.ts';

const text = (v: unknown, max = 5000) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const object = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
function url(v: unknown) {
  const value = text(v, 2000);
  if (/^\/(?:api\/property-media|properties|images)\/[a-zA-Z0-9/_.-]+$/.test(value) && !value.includes('..')) return value;
  try { const parsed = new URL(value); if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) return value; } catch {}
  return '';
}
function lines(v: unknown) { return Array.isArray(v) ? [...new Set(v.map(x => text(x, 140)).filter(Boolean))].slice(0, 80) : []; }
export function parseAdminProperty(input: unknown, previous?: Property): { property: Property; contact: ListingContact } {
  const body = object(input), p = object(body.property), rawDetails = object(p.details), values = object(rawDetails.values);
  const fail = (message: string): never => { throw new Error(message); };
  const availability=p.availability===undefined?previous?.availability||'available':text(p.availability);if(!['available','sold','rented','expired'].includes(availability))fail('Choose valid property availability.');
  const title = text(p.title, 100), locality = text(p.locality, 100), type = text(p.type), purpose = text(p.purpose), status = text(p.status) || 'published';
  if (title.length < 4 || locality.length < 2) fail('Enter a property title and locality.');
  if (!isJaipurCity(text(p.city)) || !['Buy', 'Rent'].includes(purpose) || !['Apartment', 'Villa', 'Independent House', 'Plot'].includes(type) || !['published', 'draft', 'archived'].includes(status)) fail('Choose valid property, purpose, city and publication status.');
  const number = (v: unknown, label: string, min = 0, max = 100000000000) => { const n = Number(v); if (v === '' || v == null || !Number.isFinite(n) || n < min || n > max) fail(`Enter a valid ${label}.`); return n; };
  const area = number(p.area, 'area', type === 'Plot' ? 0 : 1, 10000000), image = url(p.image), description = text(p.description);
  if (!image || description.length < 40) fail('Add a valid cover image and a description of at least 40 characters.');
  const cleanValues: Record<string, string | number> = {};
  const known = new Set([...listingFields.filter(f => f.detail).map(f => f.key), 'areaValue', 'areaUnit', 'areaKind']);
  for (const [key, value] of Object.entries(values)) if (known.has(key) && (typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value)))) cleanValues[key] = typeof value === 'string' ? text(value, 1000) : value;
  for (const key of ['semiFurnishedPrice', 'fullyFurnishedPrice']) {
    if (type === 'Plot' || purpose !== 'Buy' || cleanValues[key] === '') delete cleanValues[key];
    else if (cleanValues[key] !== undefined) cleanValues[key] = number(cleanValues[key], 'furnishing option price', 1);
  }
  const photos = Array.isArray(rawDetails.photos) ? [...new Set([image, ...rawDetails.photos.map(url).filter(Boolean)])] : [image];
  if (photos.length > 12) fail('A listing can have up to 12 images.');
  const property: Property = { availability:availability as Property['availability'],  id: previous?.id || crypto.randomUUID(), reference: previous?.reference, createdAt: previous?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString(), title, locality, city: 'Jaipur', purpose: purpose as Property['purpose'], type, status: status as Property['status'], price: number(p.price, 'total price or monthly rent', type === 'Plot' && area === 0 ? 0 : 1), area, beds: type === 'Plot' ? 0 : number(p.beds, 'bedrooms', 0, 50), baths: type === 'Plot' ? 0 : number(p.baths, 'bathrooms', 0, 50), image, description, featured: p.featured === true,
    details: { values: cleanValues, photos, amenities: lines(rawDetails.amenities), furnishingItems: lines(rawDetails.furnishingItems), hiddenFields: lines(rawDetails.hiddenFields).filter(canToggleListingField) } };
  if (Boolean(p.latitude != null && p.latitude !== '') !== Boolean(p.longitude != null && p.longitude !== '')) fail('Enter both map coordinates or leave both blank.');
  if (p.latitude != null && p.latitude !== '') { property.latitude = number(p.latitude, 'latitude', -90, 90); property.longitude = number(p.longitude, 'longitude', -180, 180); }
  const pricing = object(p.pricing), offer = object(p.plotOffer);
  if (type === 'Plot') {
    const rate = number(pricing.ratePerGaj, 'price per gaj', 1);
    property.pricing = { basis: 'per-gaj', ratePerGaj: rate, from: pricing.from === true };
    if (offer.minGaj !== undefined) {
      const minGaj = number(offer.minGaj, 'minimum plot size', 1, 1000000), maxGaj = number(offer.maxGaj, 'maximum plot size', minGaj, 1000000);
      property.plotOffer = { minGaj, maxGaj, layoutUrl: offer.layoutUrl ? url(offer.layoutUrl) || fail('Enter a valid layout URL.') : '', note: text(offer.note) };
      property.area = minGaj * 9; property.price = rate * minGaj;
      cleanValues.areaValue = minGaj; cleanValues.areaUnit = 'Gaj (sq.yd)'; cleanValues.areaKind = 'Plot area';
    } else property.price = Math.round(rate * area / 9 * 100) / 100;
    if (property.price > 100000000000) fail('Total price is too large.');
  }
  if (!Number.isInteger(property.beds) || !Number.isInteger(property.baths)) fail('Bedrooms and bathrooms must be whole numbers.');
  const brochure = object(p.brochure);
  if (brochure.url) property.brochure = { url: url(brochure.url) || fail('Enter a valid brochure URL.'), name: text(brochure.name, 160) || 'Property brochure' };
  const dealer = object(p.dealer);
  if (dealer.name) {
    const phone = text(dealer.phone, 24).replace(/[\s()-]/g, ''), whatsapp = text(dealer.whatsapp, 24).replace(/[\s()-]/g, ''), email = text(dealer.email, 200);
    if (!/^\+?[1-9]\d{6,14}$/.test(phone) || (whatsapp && !/^\+?[1-9]\d{6,14}$/.test(whatsapp)) || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) fail('Enter valid dealer phone, WhatsApp and email details.');
    property.dealer = { name: text(dealer.name, 100), company: text(dealer.company, 120), phone, whatsapp, email, address: text(dealer.address, 240) };
  }
  const resources = object(p.projectResources);
  if (Object.keys(resources).length) {
    property.projectResources = { developer: text(resources.developer, 160), status: text(resources.status, 100), approval: text(resources.approval, 300), finance: text(resources.finance, 1000), maintenance: text(resources.maintenance, 300), launchDate: text(resources.launchDate, 100), links: [] };
    if (Array.isArray(resources.links)) property.projectResources.links = resources.links.slice(0, 20).map(v => { const item = object(v); return { label: text(item.label, 100), url: url(item.url) || fail('Use HTTPS URLs for project links.') }; });
    if (Array.isArray(resources.rateTiers)) property.projectResources.rateTiers = resources.rateTiers.slice(0, 20).map(v => { const item = object(v); return { label: text(item.label, 100), ratePerGaj: number(item.ratePerGaj, 'rate per gaj', 1) }; });
    if (Array.isArray(resources.distances)) property.projectResources.distances = resources.distances.slice(0, 30).map(v => { const item = object(v); return { label: text(item.label, 100), km: number(item.km, 'distance', 0, 10000) }; });
  }
  property.presentation = parsePropertyPresentation(p.presentation === undefined ? previous?.presentation : p.presentation);
  if (p.seo === undefined && previous?.seo) property.seo = previous.seo;
  if (p.seo !== undefined) {
    if (!p.seo || typeof p.seo !== 'object' || Array.isArray(p.seo)) fail('Enter valid SEO settings.');
    const seo = object(p.seo);
    if ((seo.title !== undefined && (typeof seo.title !== 'string' || seo.title.trim().length > 100)) || (seo.description !== undefined && (typeof seo.description !== 'string' || seo.description.trim().length > 320))) fail('SEO title must be up to 100 characters and description up to 320 characters.');
    if(seo.noindex!==undefined&&typeof seo.noindex!=='boolean')fail('Choose a valid indexing option.');
    const socialImage=seo.socialImage===undefined?previous?.seo?.socialImage||'':url(seo.socialImage);if(seo.socialImage&&!socialImage)fail('Enter a valid social sharing image URL.');
    const keywordText=(value:unknown)=>{if(typeof value!=='string'||value.trim().length>160)fail('Use a primary keyword up to 160 characters.');return (value as string).trim();};
    const keywordList=(value:unknown)=>{if(!Array.isArray(value)||value.length>10||value.some(item=>typeof item!=='string'||item.trim().length>120))fail('Use up to 10 keyword phrases, each up to 120 characters.');return [...new Set((value as string[]).map(item=>item.trim()).filter(Boolean))];};
    const keywordFields={
      ...(seo.primaryKeyword!==undefined?{primaryKeyword:keywordText(seo.primaryKeyword)}:previous?.seo?.primaryKeyword!==undefined?{primaryKeyword:previous.seo.primaryKeyword}:{}),
      ...(seo.secondaryKeywords!==undefined?{secondaryKeywords:keywordList(seo.secondaryKeywords)}:previous?.seo?.secondaryKeywords!==undefined?{secondaryKeywords:previous.seo.secondaryKeywords}:{}),
      ...(seo.semanticKeywords!==undefined?{semanticKeywords:keywordList(seo.semanticKeywords)}:previous?.seo?.semanticKeywords!==undefined?{semanticKeywords:previous.seo.semanticKeywords}:{}),
    };
    property.seo = { ...keywordFields, title: text(seo.title, 100), description: text(seo.description, 320),...(seo.noindex!==undefined?{noindex:seo.noindex===true}:previous?.seo?.noindex!==undefined?{noindex:previous.seo.noindex}:{}),...(socialImage?{socialImage}:{}) };
  }
  const contact = object(body.contact), name = text(contact.name, 100), email = text(contact.email, 200), phone = text(contact.phone, 24);
  if ((email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) || (phone && !/^[+\d\s()-]{7,24}$/.test(phone))) fail('Enter valid private advertiser contact details.');
  return { property: applyCompanyContact(property), contact: { name, email, phone } };
}

import {parseWebsiteServices,parseWebsiteFaqs,parseWebsiteCategories} from './website-content.ts';
import { defaultSiteSettings } from './public-business.ts';
export function publicSiteSettings(input: unknown) {
  const result = { ...defaultSiteSettings };
  if (!input || typeof input !== 'object') return result;
  const value = input as Record<string, unknown>;
  for (const key of Object.keys(result) as (keyof typeof result)[]) if (typeof value[key] === 'string') result[key] = value[key];
  return result;
}
export function validateSiteSettings(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Submit valid website settings.');
  const result = publicSiteSettings(input);
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(defaultSiteSettings, key)) throw new Error(`Unknown setting: ${key}`);
    if (typeof value !== 'string' || value.length > (['servicesJson','faqsJson','categoriesJson'].includes(key)?20000:2000)) throw new Error(`Invalid value for ${key}.`);
    result[key as keyof typeof result] = value.trim();
  }
  for (const key of ['name', 'phone', 'whatsapp', 'email', 'address', 'mapsUrl', 'logoUrl', 'heroTitle', 'seoTitle'] as const) {
    if (!result[key]) throw new Error(`${key} is required.`);
  }
  for (const key of ['phone', 'whatsapp'] as const) {
    const number = result[key].replace(/[\s()-]/g, '');
    result[key] = /^\d{10}$/.test(number) ? `+91${number}` : number;
    if (!/^\+[1-9]\d{6,14}$/.test(result[key])) throw new Error(`${key}: enter a valid number with country code.`);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result.email)) throw new Error('Enter a valid email address.');
  for (const key of ['mapsUrl', 'facebookUrl', 'instagramUrl', 'youtubeUrl', 'linkedinUrl'] as const) {
    if (result[key] && !safeSettingUrl(result[key], false)) throw new Error(`${key}: use an HTTPS URL.`);
  }
  for (const key of ['logoUrl', 'heroImage', 'heroInteriorImage', 'aboutImage'] as const) {
    if (!safeSettingUrl(result[key], true)) throw new Error(`${key}: use a local image path or HTTPS URL.`);
  }
  result.categoriesJson=JSON.stringify(parseWebsiteCategories(result.categoriesJson));
  result.servicesJson=JSON.stringify(parseWebsiteServices(result.servicesJson));
  result.faqsJson=JSON.stringify(parseWebsiteFaqs(result.faqsJson));
  const latitude = result.officeLatitude, longitude = result.officeLongitude;
  if (Boolean(latitude) !== Boolean(longitude) || (latitude && (!Number.isFinite(Number(latitude)) || Math.abs(Number(latitude)) > 90 || !Number.isFinite(Number(longitude)) || Math.abs(Number(longitude)) > 180))) throw new Error('Enter both valid office latitude and longitude, or leave both empty.');
  return result;
}
export function safeSettingUrl(value: string, local: boolean) {
  if (local && /^\/(?!\/)[^\s\\<>]*$/.test(value)) return true;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; } catch { return false; }
}

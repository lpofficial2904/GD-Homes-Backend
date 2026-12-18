import { storageMode } from './storage-config.ts';
import { defaultSiteSettings } from './public-business.ts';
export { defaultSiteSettings } from './public-business.ts';

export function publicSiteSettings(input: unknown) {
  const result = { ...defaultSiteSettings };
  if (!input || typeof input !== 'object') return result;
  const value = input as Record<string, unknown>;
  for (const key of Object.keys(result) as (keyof typeof result)[]) if (typeof value[key] === 'string') result[key] = value[key];
  return result;
}
export async function readSiteSettings() {
  if (storageMode() === 'json') return { ...defaultSiteSettings };
  const { getMongoDatabase } = await import('./mongodb.ts');
  const row = await (await getMongoDatabase()).collection<{ _id: string; value: typeof defaultSiteSettings }>('site_settings').findOne({ _id: 'public' });
  return publicSiteSettings(row?.value);
}

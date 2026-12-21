import { publicSiteSettings, validateSiteSettings } from './site-settings-public.ts';
export { publicSiteSettings, validateSiteSettings } from './site-settings-public.ts';
import { storageMode } from './storage-config.ts';
import { defaultSiteSettings } from './public-business.ts';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
export { defaultSiteSettings } from './public-business.ts';

export async function readSiteSettings() {
  if (storageMode() === 'json') {
    try { return publicSiteSettings(JSON.parse(await readFile(path.join(process.cwd(), 'data/site-settings.json'), 'utf8'))); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; return { ...defaultSiteSettings }; }
  }
  const { getMongoDatabase } = await import('./mongodb.ts');
  const row = await (await getMongoDatabase()).collection<{ _id: string; value: typeof defaultSiteSettings }>('site_settings').findOne({ _id: 'public' });
  return publicSiteSettings(row?.value);
}

let settingsQueue: Promise<unknown> = Promise.resolve();
export function saveSiteSettings(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Promise.reject(new Error('Submit valid website settings.'));
  const operation = settingsQueue.then(async () => {
    const value = validateSiteSettings({ ...await readSiteSettings(), ...(input as Record<string, unknown>) });
    if (storageMode() === 'mongodb') {
      const { getMongoDatabase } = await import('./mongodb.ts');
      await (await getMongoDatabase()).collection<{ _id: string; value: typeof value; updatedAt: string }>('site_settings').updateOne({ _id: 'public' }, { $set: { value, updatedAt: new Date().toISOString() } }, { upsert: true });
    } else {
      const directory = path.join(process.cwd(), 'data');
      await mkdir(directory, { recursive: true });
      const filename = path.join(directory, 'site-settings.json');
      await writeFile(`${filename}.tmp`, JSON.stringify(value, null, 2), 'utf8');
      await rename(`${filename}.tmp`, filename);
    }
    return value;
  });
  settingsQueue = operation.catch(() => {});
  return operation;
}

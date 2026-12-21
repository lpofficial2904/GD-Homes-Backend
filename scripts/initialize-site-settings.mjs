import dotenv from 'dotenv';
import { mkdir, writeFile } from 'node:fs/promises';
import { readSiteSettings, saveSiteSettings } from '../lib/site-settings.ts';
import { storageMode } from '../lib/storage-config.ts';
import { closeMongo } from '../lib/mongodb.ts';
dotenv.config({ quiet: true });
try {
  const current = await readSiteSettings();
  const directory = `data/backups/site-settings-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  await mkdir(directory, { recursive: true });
  await writeFile(`${directory}/before.json`, JSON.stringify(current, null, 2), { mode: 0o600 });
  await saveSiteSettings(current);
  const saved = await readSiteSettings();
  if (JSON.stringify(current) !== JSON.stringify(saved)) throw new Error('Settings read-back did not match.');
  console.log(`Public website settings initialized and verified in ${storageMode()} storage (${Object.keys(saved).length} fields). Existing company details preserved; private backup saved.`);
} finally { await closeMongo(); }

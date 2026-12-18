import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { getMongoDatabase, closeMongo, mongoDatabaseName } from '../lib/mongodb.ts';
import { readMongoStore, updateMongoStore } from '../lib/mongo-store.ts';
import { saveMongoMedia, readMongoMedia } from '../lib/mongo-media.ts';
import { mediaExtension, mediaNamePattern } from '../lib/property-media.ts';
import { validateMigrationData, mergeMigrationData } from '../lib/migration-data.ts';
import { ensureReadableReferences } from '../lib/readable-references.ts';
import { defaultSiteSettings } from '../lib/site-settings.ts';
import { readLocalCredential } from '../src/admin-auth.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
dotenv.config({ path: path.join(root, '.env'), quiet: true });
const args = process.argv.slice(2);
const option = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
const dryRun = args.includes('--dry-run');
const source = path.resolve(option('--source', 'data/gd-homes.json'));
const publicRoot = path.resolve(option('--public-dir', '../frontend/public'));
const mediaRoot = path.resolve(option('--media-dir', 'data/property-media'));
const publicOrigin = new URL(process.env.PUBLIC_SITE_URL || 'https://gdhomes.in').origin;
const mediaOrigin = new URL(process.env.MIGRATION_MEDIA_ORIGIN || 'https://api.gdhomes.in').origin;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const safeFailure = error => error instanceof Error && /^(Set |Use |The |A |An |Migration|Duplicate|Source|Existing|Missing|Unsupported|External|Media|Atlas|Verification)/.test(error.message) ? error.message : `Migration failed (${String(error?.codeName || error?.code || error?.name || 'database/network error').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60)}). Check Atlas credentials, Network Access and connectivity.`;

async function loadMedia(reference) {
  const url = new URL(reference, publicOrigin);
  if (![publicOrigin, mediaOrigin].includes(url.origin)) throw new Error('External media needs to be imported from an explicitly trusted source first.');
  const pathname = decodeURIComponent(url.pathname);
  const uploaded = pathname.startsWith('/api/property-media/');
  const filename = pathname.split('/').pop();
  if (uploaded && !mediaNamePattern.test(filename)) throw new Error('Unsupported uploaded media filename.');
  if (!uploaded && !/^\/(properties|images)\/.+\.(png|jpe?g|webp|pdf|svg)$/i.test(pathname)) throw new Error('Unsupported property media path.');
  const local = uploaded ? path.join(mediaRoot, filename) : path.resolve(publicRoot, '.' + pathname);
  if (!uploaded && !local.startsWith(publicRoot + path.sep)) throw new Error('Media path is outside the public assets directory.');
  let bytes;
  try { bytes = await fs.readFile(local); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const remote = new URL(pathname, uploaded ? mediaOrigin : publicOrigin);
    const response = await fetch(remote, { redirect: 'error', signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error('Missing property media. Restore the source file or check MIGRATION_MEDIA_ORIGIN before migrating.');
    const declared = Number(response.headers.get('content-length'));
    if (declared > 150 * 1024 * 1024) throw new Error('Media exceeds the migration size limit.');
    bytes = Buffer.from(await response.arrayBuffer());
  }
  if (!bytes.length || bytes.length > 150 * 1024 * 1024) throw new Error('Media exceeds the migration size limit or is empty.');
  const extension = mediaExtension(bytes) || (/\.svg$/i.test(pathname) && /<svg[\s>]/i.test(bytes.subarray(0, 10000).toString()) ? 'svg' : null);
  if (!extension) throw new Error('Unsupported property media content.');
  const hash = sha(bytes), hex = hash.slice(0, 32);
  const name = uploaded ? filename : `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}.${extension}`;
  return { name, bytes, hash };
}

async function main() {
  const bytes = await fs.readFile(source);
  const input = validateMigrationData(JSON.parse(bytes.toString('utf8')));
  ensureReadableReferences(input);
  const db = await getMongoDatabase();
  await db.command({ ping: 1 });
  const current = await readMongoStore();
  const additions = mergeMigrationData(structuredClone(current), input);
  console.log(JSON.stringify({ mode: dryRun ? 'dry-run' : 'import', database: mongoDatabaseName(), source: { properties: input.properties.length, enquiries: input.enquiries.length, contacts: Object.keys(input.listingContacts).length, deleted: input.deletedProperties.length }, additions }));
  if (dryRun) return;
  const backupRoot = path.join(root, 'data/backups/mongodb-' + Date.now());
  await fs.mkdir(backupRoot, { recursive: true });
  await fs.writeFile(path.join(backupRoot, 'source.json'), bytes, { mode: 0o600 });
  await fs.writeFile(path.join(backupRoot, 'database-before.json'), JSON.stringify(current, null, 2), { mode: 0o600 });
  const known = new Set(current.properties.map(property => property.id));
  const deleted = new Set([...(current.deletedProperties || []), ...input.deletedProperties].map(property => property.id));
  const importedMedia = new Map();
  async function migrateMedia(reference) {
    if (!reference) return reference;
    if (importedMedia.has(reference)) return importedMedia.get(reference);
    const { name, bytes, hash } = await loadMedia(reference);
    await saveMongoMedia(name, bytes);
    const stored = await readMongoMedia(name);
    if (!stored || sha(stored) !== hash) throw new Error('Verification failed for a migrated media file.');
    const url = `/api/property-media/${name}`;
    importedMedia.set(reference, url);
    return url;
  }
  for (const property of input.properties) if (!known.has(property.id) && !deleted.has(property.id)) {
    property.image = await migrateMedia(property.image);
    if (property.details?.photos) { const photos = []; for (const photo of property.details.photos) photos.push(await migrateMedia(photo)); property.details.photos = photos; }
    if (property.brochure?.url) property.brochure.url = await migrateMedia(property.brochure.url);
    if (property.plotOffer?.layoutUrl) property.plotOffer.layoutUrl = await migrateMedia(property.plotOffer.layoutUrl);
    for (const link of property.projectResources?.links || []) {
      const url = new URL(link.url, publicOrigin);
      if ([publicOrigin, mediaOrigin].includes(url.origin) && /^\/(api\/property-media|properties|images)\/.+\.(png|jpe?g|webp|pdf|svg)$/i.test(url.pathname)) link.url = await migrateMedia(link.url);
    }
  }
  // Preserve unused uploaded files too; do not discard existing media during a migration.
  for (const name of await fs.readdir(mediaRoot).catch(error => { if (error.code === 'ENOENT') return []; throw error; })) if (mediaNamePattern.test(name)) await migrateMedia(`/api/property-media/${name}`);
  const result = await updateMongoStore(target => mergeMigrationData(target, input));
  await db.collection('site_settings').updateOne({ _id: 'public' }, { $setOnInsert: { value: defaultSiteSettings, createdAt: new Date().toISOString() } }, { upsert: true });
  const credential = args.includes('--skip-admin') ? null : await readLocalCredential();
  if (credential) await db.collection('admin_credentials').updateOne({ _id: 'primary' }, { $setOnInsert: credential }, { upsert: true });
  const after = await readMongoStore();
  for (const row of input.enquiries) if (!after.enquiries.some(saved => saved.id === row.id)) throw new Error('Verification failed: an enquiry is missing after migration.');
  for (const row of input.properties) if (!deleted.has(row.id) && !after.properties.some(saved => saved.id === row.id)) throw new Error('Verification failed: a property is missing after migration.');
  await db.collection('migration_runs').updateOne({ _id: sha(bytes) }, { $set: { completedAt: new Date().toISOString(), additions: result, mediaVerified: importedMedia.size } }, { upsert: true });
  console.log(JSON.stringify({ completed: true, added: result, mediaVerified: importedMedia.size, databaseTotals: { properties: after.properties.length, enquiries: after.enquiries.length }, originalsRetained: true }));
}
try { await main(); }
catch (error) { console.error(safeFailure(error)); process.exitCode = 1; }
finally { await closeMongo().catch(() => {}); }

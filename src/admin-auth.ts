import { storageMode } from '../lib/storage-config.ts';
﻿import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { readFile, mkdir, writeFile, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'dotenv';

export type AdminCredential = { username: string; passwordHash: string; updatedAt: string };
const filename = () => path.join(process.cwd(), 'data', 'admin-auth.json');
const envFilename = () => path.join(process.cwd(), '.env');
async function envContents() {
  try { return await readFile(envFilename(), 'utf8'); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return ''; throw error; }
}
export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}
export function verifyPassword(password: string, hash: string) {
  const [salt, expected] = hash.split(':');
  if (!salt || !/^[a-f0-9]{128}$/.test(expected || '') || password.length > 256) return false;
  return timingSafeEqual(Buffer.from(expected, 'hex'), scryptSync(password, salt, 64));
}
export async function readLocalCredential(): Promise<AdminCredential | null> {
  const env = parse(await envContents());
  const username = env.ADMIN_USERNAME || process.env.ADMIN_USERNAME;
  const passwordHash = env.ADMIN_PASSWORD_HASH || process.env.ADMIN_PASSWORD_HASH;
  if (username && passwordHash) {
    if (!/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(passwordHash)) throw new Error('Admin authentication configuration is invalid.');
    return { username, passwordHash, updatedAt: env.ADMIN_CREDENTIAL_UPDATED_AT || '' };
  }
  try { return JSON.parse(await readFile(filename(), 'utf8')); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error; }
}
export async function readCredential(): Promise<AdminCredential | null> {
  if (storageMode() === 'json') return readLocalCredential();
  const { getMongoDatabase } = await import('../lib/mongodb.ts');
  const row = await (await getMongoDatabase()).collection<AdminCredential & { _id: string }>('admin_credentials').findOne({ _id: 'primary' });
  if (!row) return null;
  return { username: row.username, passwordHash: row.passwordHash, updatedAt: row.updatedAt };
}
export async function saveCredential(value: AdminCredential) {
  if (storageMode() === 'mongodb') {
    const { getMongoDatabase } = await import('../lib/mongodb.ts');
    await (await getMongoDatabase()).collection<AdminCredential & { _id: string }>('admin_credentials').replaceOne({ _id: 'primary' }, value, { upsert: true });
    return;
  }
  let contents = await envContents();
  for (const [key, entry] of Object.entries({ ADMIN_USERNAME: value.username, ADMIN_PASSWORD_HASH: value.passwordHash, ADMIN_CREDENTIAL_UPDATED_AT: value.updatedAt })) {
    const pattern = new RegExp(`^(?:export\\s+)?${key}\\s*=.*$`, 'gm');
    const line = `${key}=${JSON.stringify(entry)}`;
    contents = pattern.test(contents) ? contents.replace(pattern, () => line) : `${contents.trimEnd()}\n${line}\n`;
  }
  await writeFile(`${envFilename()}.tmp`, contents, { mode: 0o600 });
  await rename(`${envFilename()}.tmp`, envFilename());
  await mkdir(path.dirname(filename()), { recursive: true });
  await unlink(filename()).catch(() => {});
  await unlink(path.join(process.cwd(), 'data', 'admin-access.txt')).catch(() => {});
}
export const sessionLifetime = 8 * 60 * 60 * 1000;
export function createSessionManager(now = () => Date.now()) {
  const sessions = new Map<string, { username: string; expires: number; version: string }>();
  const digest = (token: string) => createHash('sha256').update(token).digest('hex');
  return {
    create(username: string, version: string) {
      for (const [key, value] of sessions) if (value.expires <= now()) sessions.delete(key);
      const token = randomBytes(32).toString('hex');
      sessions.set(digest(token), { username, expires: now() + sessionLifetime, version }); return token;
    },
    get(token: string, version: string) { const value = sessions.get(digest(token)); return value && value.expires > now() && value.version === version ? value : null; },
    remove(token: string) { sessions.delete(digest(token)); },
    clear() { sessions.clear(); },
  };
}

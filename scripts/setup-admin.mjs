import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { closeMongo } from '../lib/mongodb.ts';
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
﻿import { randomBytes } from 'node:crypto';
import { writeFile, mkdir } from 'node:fs/promises';
import { readCredential, saveCredential, hashPassword } from '../src/admin-auth.ts';
const existing = await readCredential();
const reset = process.argv.includes('--reset');
if (existing && !reset) { console.log('Admin login already configured. Use Settings to change the password.'); process.exit(0); }
const username = process.argv.slice(2).find(value => value !== '--reset') || existing?.username || 'admin';
if (!/^[a-zA-Z0-9@._-]{3,100}$/.test(username)) throw new Error('Use a username with 3–100 letters, numbers or @._-');
const password = randomBytes(18).toString('base64url');
await saveCredential({ username, passwordHash: hashPassword(password), updatedAt: new Date().toISOString() });
await mkdir('data', { recursive: true });
await writeFile('data/admin-access.txt', `GD Homes Admin\nURL: http://localhost:3002\nUsername: ${username}\nInitial password: ${password}\n\nChange this password in Admin > Settings after signing in.\nKeep this file private. Never upload data/ or .env files to GitHub.\n`, { mode: 0o600 });
console.log('Admin login created. Open backend/data/admin-access.txt privately for the initial password.');

await closeMongo();

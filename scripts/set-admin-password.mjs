import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { closeMongo } from '../lib/mongodb.ts';
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
﻿import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { hashPassword, saveCredential } from '../src/admin-auth.ts';
const username = process.argv[2] || 'admin';
if (!/^[a-zA-Z0-9@._-]{3,100}$/.test(username)) throw new Error('Use a username with 3–100 letters, numbers or @._-');
if (!process.stdin.isTTY) { console.error('Run this command in an interactive server terminal. Passwords are read privately, not from command-line arguments.'); process.exitCode = 1; }
else {
  const quiet = new Writable({ write(_chunk, _encoding, callback) { callback(); } });
  const reader = createInterface({ input: process.stdin, output: quiet, terminal: true });
  try {
    process.stdout.write('New admin password (hidden): '); const password = await reader.question('');
    process.stdout.write('\nConfirm password (hidden): '); const confirmation = await reader.question('');
    process.stdout.write('\n');
    if (password !== confirmation) throw new Error('Passwords do not match. No changes made.');
    if (password.length < 10 || password.length > 128) throw new Error('Use 10–128 characters. No changes made.');
    await saveCredential({ username, passwordHash: hashPassword(password), updatedAt: new Date().toISOString() });
    console.log(`Admin password updated for ${username}. Saved privately as a password hash in the configured storage. Existing sessions and old login lockouts will be invalidated by the updated backend.`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { reader.close(); await closeMongo(); }
}

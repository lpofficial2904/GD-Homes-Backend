import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { hashPassword, saveCredential, readCredential, verifyPassword } from '../src/admin-auth.ts';

test('admin credentials persist as a hash in backend env, preserve SMTP values and replace legacy credentials', async () => {
  const before = process.cwd(), temporary = await mkdtemp(path.join(os.tmpdir(), 'gd-admin-auth-'));
  try {
    process.chdir(temporary);
    await writeFile('.env', '# Existing configuration\nSMTP_USER=mail@example.com\nSMTP_PASS=test-only-placeholder\nPORT=4000\n');
    const credential = { username: 'admin', passwordHash: hashPassword('Test-only-password-123'), updatedAt: new Date().toISOString() };
    await saveCredential(credential);
    let stored = await readCredential(); assert.equal(stored.username, 'admin'); assert.ok(verifyPassword('Test-only-password-123', stored.passwordHash));
    const contents = await readFile('.env','utf8'); assert.ok(contents.includes('SMTP_PASS=test-only-placeholder')); assert.ok(contents.includes('PORT=4000')); assert.ok(!contents.includes('Test-only-password-123'));
    await saveCredential({ ...credential, passwordHash: hashPassword('Another-test-password-123') });
    stored = await readCredential(); assert.ok(verifyPassword('Another-test-password-123', stored.passwordHash)); assert.equal(verifyPassword('Test-only-password-123', stored.passwordHash), false);
    const updated = await readFile('.env','utf8'); assert.equal((updated.match(/^ADMIN_PASSWORD_HASH=/gm) || []).length, 1);
  } finally { process.chdir(before); const resolved=path.resolve(temporary); if(path.dirname(resolved)!==path.resolve(os.tmpdir()) || !path.basename(resolved).startsWith('gd-admin-auth-')) throw new Error('Unexpected test directory.'); await rm(resolved,{recursive:true,force:true}); }
});

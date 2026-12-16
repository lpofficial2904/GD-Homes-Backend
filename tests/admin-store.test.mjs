import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

test('deleted seed listings stay deleted and drafts/archives stay out of the public catalogue', async () => {
  const cwd = process.cwd(), directory = await mkdtemp(path.join(os.tmpdir(), 'gd-admin-store-'));
  process.chdir(directory);
  try {
    const { readStore, updateStore } = await import('../lib/store.ts');
    const { GET } = await import('../routes/properties.ts');
    const { POST } = await import('../routes/enquiries.ts');
    const original = await readStore(), removed = original.properties[0];
    await updateStore(data => {
      data.deletedProperties = [{ id: removed.id, reference: removed.reference }]; data.properties = data.properties.filter(p => p.id !== removed.id);
      data.properties[0].status = 'draft'; data.properties[1].status = 'archived';
      data.properties[2].updatedAt = new Date().toISOString(); delete data.properties[2].latitude; delete data.properties[2].longitude;
    });
    const persisted = await readStore(); assert.equal(persisted.properties.some(p => p.id === removed.id), false); assert.equal(persisted.properties[2].latitude, undefined);
    const visible = await (await GET()).json(); assert.equal(visible.length, original.properties.length - 3); assert.ok(visible.every(p => p.status !== 'draft' && p.status !== 'archived'));
    const response = await POST(new Request('http://localhost/api/enquiries', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({propertyId:persisted.properties[0].id,name:'Test Customer',email:'test@example.com',phone:'9999999999',message:'Please call me.'})}));assert.equal(response.status,404);assert.equal((await readStore()).enquiries.length,0);
  } finally { process.chdir(cwd); const resolved=path.resolve(directory); if(path.dirname(resolved)!==path.resolve(os.tmpdir()) || !path.basename(resolved).startsWith('gd-admin-store-')) throw new Error('Unexpected test directory.'); await rm(resolved,{recursive:true,force:true}); }
});

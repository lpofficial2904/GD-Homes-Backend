import { GridFSBucket } from 'mongodb';
import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { getMongoDatabase, ensureMongoSchema } from './mongodb.ts';

export async function saveMongoMedia(name: string, bytes: Uint8Array) {
  await ensureMongoSchema();
  const db = await getMongoDatabase(), bucket = new GridFSBucket(db, { bucketName: 'property_media' });
  const hash = createHash('sha256').update(bytes).digest('hex');
  const existing = await bucket.find({ filename: name }).next();
  if (existing) { if (existing.metadata?.sha256 !== hash) throw new Error('A different media file already uses this filename.'); return; }
  const stream = bucket.openUploadStream(name, { metadata: { sha256: hash } });
  try { await pipeline(Readable.from([Buffer.from(bytes)]), stream); }
  catch (error) { await stream.abort().catch(() => {}); throw error; }
}
export async function readMongoMedia(name: string): Promise<Buffer | null> {
  const bucket = new GridFSBucket(await getMongoDatabase(), { bucketName: 'property_media' });
  const file = await bucket.find({ filename: name }).next();
  if (!file) return null;
  const chunks: Buffer[] = [];
  for await (const chunk of bucket.openDownloadStream(file._id)) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

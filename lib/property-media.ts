import { storageMode } from './storage-config.ts';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const mediaDirectory = path.join(process.cwd(), 'data', 'property-media');
export const mediaNamePattern = /^[a-f0-9-]{36}\.(jpg|png|webp|pdf|svg)$/;
export function mediaExtension(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (Buffer.from(bytes.subarray(0, 8)).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png';
  if (Buffer.from(bytes.subarray(0, 4)).toString() === 'RIFF' && Buffer.from(bytes.subarray(8, 12)).toString() === 'WEBP') return 'webp';
  if (Buffer.from(bytes.subarray(0, 5)).toString() === '%PDF-') return 'pdf';
  return null;
}
export async function savePropertyMedia(files: File[], brochure: boolean) {
  if (!files.length || files.length > (brochure ? 1 : 12)) throw new Error(brochure ? 'Select one PDF brochure.' : 'Select 1-12 images.');
  const prepared = [];
  for (const file of files) {
    if (!file.size || file.size > (brochure ? 10 : 5) * 1024 * 1024) throw new Error(brochure ? 'PDF must be at most 10 MB.' : 'Each image must be at most 5 MB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const extension = mediaExtension(bytes);
    if (!extension || (brochure ? extension !== 'pdf' : extension === 'pdf')) throw new Error(brochure ? 'Upload a PDF brochure.' : 'Upload JPG, PNG or WebP images.');
    const mime={jpg:'image/jpeg',png:'image/png',webp:'image/webp',pdf:'application/pdf'}[extension];
    if(file.type&&file.type!==mime)throw new Error('The file content does not match its declared type.');
    const suffix=file.name.toLowerCase().split('.').at(-1);
    if(!suffix||(extension==='jpg'?!['jpg','jpeg'].includes(suffix):suffix!==extension))throw new Error('Use the correct file extension for this upload.');
    prepared.push({ bytes, name: `${randomUUID()}.${extension}` });
  }
  if (storageMode() === 'mongodb') {
    const { saveMongoMedia } = await import('./mongo-media.ts');
    for (const item of prepared) await saveMongoMedia(item.name, item.bytes);
    return prepared.map(item => `/api/property-media/${item.name}`);
  }
  await mkdir(mediaDirectory, { recursive: true });
  const urls = [];
  for (const item of prepared) { await writeFile(path.join(mediaDirectory, item.name), item.bytes, { flag: 'wx' }); urls.push(`/api/property-media/${item.name}`); }
  return urls;
}
export async function readPropertyMedia(name: string) {
  if (!mediaNamePattern.test(name)) return null;
  if (storageMode() === 'mongodb') return (await import('./mongo-media.ts')).readMongoMedia(name);
  try { return await readFile(path.join(mediaDirectory, name)); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error; }
}

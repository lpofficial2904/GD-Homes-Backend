import { savePropertyMedia } from '../lib/property-media.ts';
import {safeValidationError} from '../lib/safe-error.ts';

export async function POST(request: Request) {
  if (Number(request.headers.get('content-length')) > 65 * 1024 * 1024) return Response.json({ error: 'Upload is too large.' }, { status: 413 });
  try {
    const form = await request.formData();
    const files = form.getAll('files');
    if (files.some(file => !(file instanceof File))) throw new Error('Select valid files.');
    const urls = await savePropertyMedia(files as File[], form.get('kind') === 'brochure');
    return Response.json({ urls }, { status: 201 });
  } catch (error) { return Response.json({ error: safeValidationError(error,'Upload failed. Please retry.') }, { status: 400 }); }
}

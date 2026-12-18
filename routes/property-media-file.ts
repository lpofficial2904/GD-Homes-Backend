import { readPropertyMedia } from '../lib/property-media.ts';

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const bytes = await readPropertyMedia(name);
  if (!bytes) return new Response('File not found', { status: 404 });
  const extension = name.split('.').pop();
  return new Response(new Uint8Array(bytes), { headers: { 'X-Robots-Tag': extension === 'pdf' ? 'noindex, follow' : 'index, follow', 'Content-Type': extension === 'pdf' ? 'application/pdf' : extension === 'jpg' ? 'image/jpeg' : extension === 'svg' ? 'image/svg+xml' : `image/${extension}`, 'X-Content-Type-Options': 'nosniff', ...(extension === 'svg' ? { 'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'" } : {}), 'Content-Disposition': `inline; filename="${name}"`, 'Cache-Control': 'public, max-age=31536000, immutable' } });
}

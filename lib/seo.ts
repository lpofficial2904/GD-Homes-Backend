// Canonical URLs for links sent in enquiry emails.
export function absoluteUrl(path: string) {
  const configured = process.env.PUBLIC_SITE_URL?.trim();
  if (!configured) return undefined;
  try {
    const origin = new URL(configured);
    if (!['http:', 'https:'].includes(origin.protocol)) return undefined;
    if (['gdhomes.com', 'www.gdhomes.com'].includes(origin.hostname.toLowerCase())) return new URL(path, 'https://gdhomes.in').href;
    return new URL(path, origin.origin).href;
  } catch { return undefined; }
}

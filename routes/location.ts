import { areaFromPhoton, addressFromGoogle } from '../lib/address-detail.ts';
import { nearestNamedArea } from '../lib/local-area.ts';
import localities from '../lib/geo/jaipur-localities.json' with { type: 'json' };

let lastRequest = 0;
const json = (body: object, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (typeof body.latitude !== 'number' || typeof body.longitude !== 'number' || !Number.isFinite(body.latitude) || !Number.isFinite(body.longitude) || Math.abs(body.latitude) > 90 || Math.abs(body.longitude) > 180) return json({ error: 'Invalid coordinates.' }, 400);
    const nearby = nearestNamedArea(body.latitude, body.longitude, localities.places);
    const key = process.env.GOOGLE_MAPS_GEOCODING_API_KEY?.trim();
    const now = Date.now();
    const canCallProvider = now - lastRequest >= 1100;

    // Full address takes priority. A nearest-place record must never mask a
    // configured building/street-level geocoder or be returned as a full address.
    if (key && canCallProvider) {
      lastRequest = now;
      try {
        const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
        url.search = new URLSearchParams({ latlng: `${body.latitude},${body.longitude}`, language: 'en', key }).toString();
        const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(7000) });
        const data = response.ok ? await response.json() : null;
        const address = data?.status === 'OK' ? addressFromGoogle(data) : null;
        if (address) return json({ ...address, area: address.locality || address.street || address.building, displayLabel: address.locality || address.building || address.street, match: 'address-estimate', provider: 'google' });
      } catch { /* Preserve nearby search when the address provider fails. */ }
    }
    if (nearby) return json({ area: nearby.name, displayLabel: `Near ${nearby.name}`, match: 'nearest-place', provider: 'geonames', distanceKm: nearby.distanceKm, fullAddress: '', building: '', fullAddressAvailable: false });
    if (!canCallProvider) return json({ error: 'Please retry shortly.' }, 429);
    // Low-volume demo fallback outside the bundled Jaipur data coverage.
    lastRequest = Date.now();
    const endpoint = new URL(process.env.PHOTON_REVERSE_URL || 'https://photon.komoot.io/reverse');
    endpoint.search = new URLSearchParams({ lat: String(body.latitude), lon: String(body.longitude), lang: 'en', limit: '1', radius: '1' }).toString();
    const response = await fetch(endpoint, { cache: 'no-store', signal: AbortSignal.timeout(3000), headers: { 'User-Agent': 'GDHomesJaipur/1.0' } });
    if (!response.ok) return json({ code: 'ADDRESS_PROVIDER_UNAVAILABLE', error: 'Area-name lookup is unavailable. Enter your locality or retry Detect.' }, 502);
    const area = areaFromPhoton(await response.json());
    return area ? json({ area, match: 'locality', provider: 'photon', fullAddress: '' }) : json({ error: 'No locality name is mapped here. Enter your locality manually.' }, 404);
  } catch { return json({ error: 'Address lookup is unavailable. Please retry Detect.' }, 502); }
}

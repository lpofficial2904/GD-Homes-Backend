import {assignPropertyRoutes} from '../lib/property-url.ts';
import { readStore, updateStore } from '../lib/store.ts';
import { readSiteSettings } from '../lib/site-settings.ts';
import { readPublicProperties } from '../lib/public-catalogue.ts';
import { companyDealer } from '../lib/company-contact.ts';
import { isJaipurCity } from '../lib/service-area.ts';
import { parsePropertySubmission } from '../lib/listing-fields.ts';
import type { Property } from '../lib/properties.ts';
import { nextPropertyReference } from '../lib/readable-references.ts';

export async function GET() {
  try { const settings = await readSiteSettings(); return Response.json((await readPublicProperties()).map(property => ({ ...property, dealer: companyDealer(property.dealer, settings) })), { headers: { 'Cache-Control': 'no-store' } }); }
  catch { return Response.json({ error: 'Properties could not be loaded. Please try again.' }, { status: 500 }); }
}
export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); }
  catch { return Response.json({ error: 'Submit a valid JSON property listing.' }, { status: 400 }); }
  const parsed = parsePropertySubmission(body);
  if (!parsed.ok) return Response.json({ error: Object.values(parsed.errors)[0], fields: parsed.errors }, { status: 400 });
  const property: Property = { ...parsed.property, id: crypto.randomUUID(), featured: false, createdAt: new Date().toISOString() };
  try {
    await updateStore(data => {
      property.reference = nextPropertyReference([...data.properties, ...(data.deletedProperties || [])]);
      assignPropertyRoutes([...data.properties,property]);data.properties.unshift(property);
      data.listingContacts ??= {};
      data.listingContacts[property.id] = parsed.contact;
    });
    return Response.json(property, { status: 201 });
  } catch { return Response.json({ error: 'Unable to save property. Please try again.' }, { status: 500 }); }
}

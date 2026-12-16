import { updateStore, type Enquiry } from '../lib/store.ts';
import { propertyEnquiryDetails } from '../lib/property-enquiry-message.ts';
import { absoluteUrl } from '../lib/seo.ts';
import { sendEnquiryEmail } from '../lib/enquiry-email.ts';
import { nextEnquiryReference } from '../lib/readable-references.ts';
export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) return Response.json({ error: 'Please enter your enquiry details.' }, { status: 400 });
    const general = body.enquiryType === 'general' && (body.propertyId === undefined || body.propertyId === null);
    if (!general && (typeof body.propertyId !== 'string' || !body.propertyId.trim())) return Response.json({ error: 'Please select a property for this enquiry.' }, { status: 400 });
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const purpose = typeof body.purpose === 'string' ? body.purpose.trim() : '';
    const location = typeof body.location === 'string' ? body.location.trim() : '';
    if ((body.purpose !== undefined && !['Buy', 'Sell', 'Rent'].includes(purpose)) || (body.location !== undefined && (location.length < 2 || location.length > 100))) return Response.json({ error: 'Please select Buy, Sell or Rent and enter a valid preferred locality.' }, { status: 400 });
    if (name.length < 2 || name.length > 100 || email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^[+\d\s()-]{7,20}$/.test(phone) || message.length > 2000) return Response.json({ error: 'Please enter a valid name, email and phone number.' }, { status: 400 });
    const result = await updateStore(data => {
      const property = general ? undefined : data.properties.find(property => property.id === body.propertyId && (!property.status || property.status === 'published'));
      if (!general && !property) return null;
      const propertyPath = property ? `/properties/${encodeURIComponent(property.id)}` : '';
      const details = property ? propertyEnquiryDetails(property, absoluteUrl(propertyPath) || new URL(propertyPath, request.url).href, { name, email, phone, message }) : undefined;
      const enquiry: Enquiry = { id: crypto.randomUUID(), propertyId: general ? null : body.propertyId, enquiryType: general ? 'general' : 'property', ...(details ? { propertySnapshot: details.snapshot } : {}), ...(purpose ? { purpose: purpose as 'Buy' | 'Sell' | 'Rent' } : {}), ...(location ? { location } : {}), name, email, phone, message: details?.enquiryMessage || message, createdAt: new Date().toISOString(), emailDelivery: { status: 'pending' } };
      enquiry.reference = nextEnquiryReference(data.enquiries, enquiry.createdAt);
      data.enquiries.push(enquiry);
      return { enquiry, ...(details?.whatsappUrl ? { whatsappUrl: details.whatsappUrl, dealerName: details.dealerName } : {}) };
    });
    if (!result) return Response.json({ error: 'Property not found.' }, { status: 404 });
    const delivery = await sendEnquiryEmail(result.enquiry);
    await updateStore(data => { const saved = data.enquiries.find(enquiry => enquiry.id === result.enquiry.id); if (saved) saved.emailDelivery = delivery; });
    return Response.json({ success: true, enquiryReference: result.enquiry.reference, emailStatus: delivery.status, ...(result.whatsappUrl ? { whatsappUrl: result.whatsappUrl, dealerName: result.dealerName } : {}) }, { status: 201 });
  } catch { return Response.json({ error: 'Unable to save your enquiry. Please try again.' }, { status: 500 }); }
}

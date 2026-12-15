type PropertyRecord = { id: string; reference?: string };
type EnquiryRecord = { id: string; reference?: string; propertyId: string | null; createdAt: string; propertySnapshot?: { id: string; reference?: string } };

export function nextPropertyReference(properties: PropertyRecord[]) {
  const maximum = properties.reduce((max, property) => Math.max(max, Number(property.reference?.match(/^GD-PROP-(\d+)$/)?.[1] || 0)), 0);
  return `GD-PROP-${String(maximum + 1).padStart(6, '0')}`;
}

function referenceDay(createdAt: string) {
  const date = new Date(createdAt);
  if (!Number.isFinite(date.getTime())) return '19700101';
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)!.value).join('');
}

export function nextEnquiryReference(enquiries: Pick<EnquiryRecord, 'reference'>[], createdAt: string) {
  const prefix = `GD-ENQ-${referenceDay(createdAt)}-`;
  const maximum = enquiries.reduce((max, enquiry) => enquiry.reference?.startsWith(prefix) ? Math.max(max, Number(enquiry.reference.slice(prefix.length)) || 0) : max, 0);
  return `${prefix}${String(maximum + 1).padStart(4, '0')}`;
}

/** Add display references without changing internal IDs, links or enquiry relationships. */
export function ensureReadableReferences(data: { properties: PropertyRecord[]; enquiries: EnquiryRecord[] }) {
  const usedProperties = new Set<string>();
  for (const property of data.properties) {
    if (property.reference && !usedProperties.has(property.reference)) usedProperties.add(property.reference);
    else delete property.reference;
  }
  // Keep the familiar numeric part of existing sample references where possible.
  for (const property of data.properties) {
    const number = property.id.match(/^gd-jp-(\d+)$/)?.[1];
    const preferred = number ? `GD-PROP-${number.padStart(6, '0')}` : undefined;
    if (!property.reference && preferred && !usedProperties.has(preferred)) { property.reference = preferred; usedProperties.add(preferred); }
  }
  for (const property of data.properties) {
    if (!property.reference) { property.reference = nextPropertyReference(data.properties); usedProperties.add(property.reference); }
  }
  const usedEnquiries = new Set<string>();
  for (const enquiry of data.enquiries) {
    if (enquiry.reference && !usedEnquiries.has(enquiry.reference)) usedEnquiries.add(enquiry.reference);
    else delete enquiry.reference;
  }
  for (const enquiry of data.enquiries) {
    if (!enquiry.reference) { enquiry.reference = nextEnquiryReference(data.enquiries, enquiry.createdAt); usedEnquiries.add(enquiry.reference); }
    const property = data.properties.find(property => property.id === enquiry.propertyId);
    if (enquiry.propertySnapshot && !enquiry.propertySnapshot.reference && property?.reference) enquiry.propertySnapshot.reference = property.reference;
  }
}

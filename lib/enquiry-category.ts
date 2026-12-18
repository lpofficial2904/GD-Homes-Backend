import type { Enquiry } from './store.ts';

export type EnquiryCategory = 'property' | 'contact';
export function enquiryCategory(enquiry: Pick<Enquiry, 'propertyId' | 'propertySnapshot' | 'enquiryType'>): EnquiryCategory {
  // Old enquiries may predate enquiryType, and deleted properties retain snapshots.
  return enquiry.propertyId || enquiry.propertySnapshot || enquiry.enquiryType === 'property' ? 'property' : 'contact';
}
export function filterEnquiries(enquiries: Enquiry[], options: { category?: EnquiryCategory; query?: string; status?: string } = {}) {
  const query = (options.query || '').trim().toLowerCase();
  return enquiries.filter(enquiry => (!options.category || enquiryCategory(enquiry) === options.category)
    && `${enquiry.reference || ''} ${enquiry.name} ${enquiry.email} ${enquiry.phone} ${enquiry.propertySnapshot?.title || ''} ${enquiry.propertySnapshot?.reference || ''} ${enquiry.location || ''} ${enquiry.propertySnapshot?.location || ''}`.toLowerCase().includes(query)
    && (!options.status || options.status === 'all' || (enquiry.status || 'new') === options.status || options.status === 'mail_failed' && ['failed', 'not_configured'].includes(enquiry.emailDelivery?.status || '')));
}

import type { Property } from './properties.ts';

export const companyPhone = '+919828325258';
export const companyEmail = 'info@gdhomes.in';

/** Public enquiries always go to GD Homes; private advertiser contacts stay separate. */
export function companyDealer(dealer?: Property['dealer'], settings?: { name: string; phone: string; whatsapp: string; email: string; address: string }): NonNullable<Property['dealer']> {
  if (settings) return { ...dealer, name: settings.name, company: settings.name, phone: settings.phone, whatsapp: settings.whatsapp, email: settings.email, address: settings.address };
  return { ...dealer, name: dealer?.name || 'GD Homes', company: dealer?.company || 'GD Homes', phone: companyPhone, whatsapp: companyPhone, email: companyEmail };
}

export function applyCompanyContact<T extends { dealer?: Property['dealer'] }>(property: T): T {
  property.dealer = companyDealer(property.dealer);
  return property;
}

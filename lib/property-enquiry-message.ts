import { companyPhone } from './company-contact.ts';
import { propertyAreaLabel, type Property } from './properties.ts';
import { propertyPrice } from './property-pricing.ts';

export type PropertyEnquirySnapshot = { id: string; reference?: string; title: string; type: string; purpose: string; location: string; price: string; area: string; url: string; dealerName?: string };

export function defaultPropertyEnquiryMessage(title: string) {
  return `I am interested in ${title}. Please contact me with the latest asking price, availability, complete property details and site-visit options.`;
}

export function propertyEnquiryDetails(property: Property, url: string, customer: { name: string; email: string; phone: string; message: string }, whatsapp = companyPhone) {
  const price = propertyPrice(property);
  const enquiryMessage = customer.message.trim() || defaultPropertyEnquiryMessage(property.title);
  const snapshot: PropertyEnquirySnapshot = {
    id: property.id, reference: property.reference, title: property.title, type: property.type,
    purpose: property.purpose === 'Rent' ? 'For rent' : 'For sale',
    location: `${property.locality}, ${property.city}`,
    price: `${price.text}${price.suffix ? ' ' + price.suffix : ''}${price.plot ? ` (${price.totalLabel}: ${price.totalText})` : ''}`,
    area: propertyAreaLabel(property), url, dealerName: property.dealer?.name,
  };
  const message = [
    `Hello ${snapshot.dealerName || 'GD Homes'}, I would like to enquire about this property:`, '',
    `Property: ${snapshot.title}`, `Reference: ${snapshot.reference || snapshot.id}`, `Type: ${snapshot.type} · ${snapshot.purpose}`,
    `Location: ${snapshot.location}`, `Price: ${snapshot.price}`, `Area: ${snapshot.area}`, `Property link: ${snapshot.url}`, '',
    `Customer: ${customer.name}`, `Phone: ${customer.phone}`, `Email: ${customer.email}`,
    '', `Customer request: ${enquiryMessage}`,
    '', 'Please contact the customer at the phone number above to discuss this property’s current price and further details.',
  ].join('\n');
  const number = whatsapp.replace(/\D/g, '');
  const whatsappUrl = /^\d{7,15}$/.test(number) ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : undefined;
  return { snapshot, whatsappUrl, dealerName: snapshot.dealerName, enquiryMessage };
}

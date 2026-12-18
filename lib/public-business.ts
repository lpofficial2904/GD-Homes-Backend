import { companyEmail, companyPhone } from './company-contact.ts';
export const defaultSiteSettings = {
  name: 'GD Homes', phone: companyPhone, displayPhone: '+91 98283 25258', email: companyEmail,
  streetAddress: 'Shiv Shakti Complex, Near Shree Shyam Properties, Narayan Vihar',
  address: 'Shiv Shakti Complex, Near Shree Shyam Properties, Narayan Vihar, Jaipur, Rajasthan 302020',
  locality: 'Narayan Vihar', city: 'Jaipur', region: 'Rajasthan', postcode: '302020',
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('GD Homes, Shiv Shakti Complex, Near Shree Shyam Properties, Narayan Vihar, Jaipur, Rajasthan 302020'),
};

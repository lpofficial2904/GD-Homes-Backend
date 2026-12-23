import type {PropertyRoute} from './property-url.ts';
import type { PropertyPresentation } from './property-presentation.ts';
import type { ListingDetails } from './listing-fields.ts';
export type PlotOffer = { minGaj: number; maxGaj: number; layoutUrl: string; note: string };
export type ProjectResources = { developer: string; status: string; approval: string; finance: string; launchDate?: string; maintenance?: string; rateTiers?: { label: string; ratePerGaj: number }[]; distances?: { label: string; km: number }[]; links: { label: string; url: string }[] };
export type Property = { availability?:'available'|'sold'|'rented'|'expired'; route?:PropertyRoute; presentation?: PropertyPresentation; seo?: { title: string; description: string; noindex?:boolean; socialImage?:string;primaryKeyword?:string;secondaryKeywords?:string[];semanticKeywords?:string[] }; status?: 'published' | 'draft' | 'archived'; updatedAt?: string; projectResources?: ProjectResources; id: string; reference?: string; title: string; city: string; locality: string; purpose: 'Buy' | 'Rent'; type: string; price: number; beds: number; baths: number; area: number; image: string; description: string; featured: boolean; latitude?: number; longitude?: number; details?: ListingDetails; createdAt?: string; brochure?: { url: string; name: string }; dealer?: { name: string; company?: string; phone: string; whatsapp?: string; email?: string; address?: string }; plotOffer?: PlotOffer; pricing?: { basis: 'per-gaj'; ratePerGaj: number; from?: boolean } };
export const photos = {
  hero: '/images/properties/hero.jpg',
  villa: '/images/properties/villa.jpg',
  living: '/images/properties/living.jpg',
  house: '/images/properties/house.jpg',
  interior: '/images/properties/interior.jpg',
};
const description = 'A thoughtfully designed home with generous living spaces, natural light and beautifully finished interiors. Discover comfortable everyday living with excellent neighbourhood connectivity. Send an enquiry to arrange a viewing and discuss availability.';
// Illustrative Jaipur listings with representative neighbourhood points, not verified addresses.
export const seedProperties: Property[] = [
  { id: "gd-jp-101", title: "The Mansarovar Residence", locality: "Mansarovar", purpose: "Buy", type: "Apartment", price: 8500000, beds: 3, baths: 3, area: 1850, latitude: 26.855, longitude: 75.764, featured: true, city: "Jaipur", image: photos.living, description },
  { id: "gd-jp-102", title: "Vaishali Garden Villa", locality: "Vaishali Nagar", purpose: "Buy", type: "Villa", price: 18500000, beds: 4, baths: 4, area: 3000, latitude: 26.912, longitude: 75.743, featured: true, city: "Jaipur", image: photos.villa, description },
  { id: "gd-jp-103", title: "Jagatpura Skyline Apartment", locality: "Jagatpura", purpose: "Rent", type: "Apartment", price: 25000, beds: 2, baths: 2, area: 1250, latitude: 26.84, longitude: 75.832, featured: true, city: "Jaipur", image: photos.interior, description },
  { id: "gd-jp-104", title: "Sanganer Courtyard Home", locality: "Sanganer", purpose: "Buy", type: "Independent House", price: 6500000, beds: 3, baths: 2, area: 1600, latitude: 26.821, longitude: 75.791, featured: false, city: "Jaipur", image: photos.house, description },
  { id: "gd-jp-105", title: "Malviya Park Residence", locality: "Malviya Nagar", purpose: "Rent", type: "Apartment", price: 32000, beds: 3, baths: 2, area: 1650, latitude: 26.855, longitude: 75.814, featured: false, city: "Jaipur", image: photos.living, description },
  { id: "gd-jp-106", title: "Ajmer Road Private Villa", locality: "Ajmer Road", purpose: "Buy", type: "Villa", price: 12500000, beds: 4, baths: 3, area: 2800, latitude: 26.881, longitude: 75.706, featured: false, city: "Jaipur", image: photos.hero, description },
];
export function formatPrice(price: number) {
  if (price >= 10000000) return `₹${(price / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
  if (price >= 100000) return `₹${(price / 100000).toFixed(1).replace(/\.0$/, '')} Lac`;
  return `₹${price.toLocaleString('en-IN')}`;
}

export function propertyAreaLabel(property: Pick<Property, 'area' | 'plotOffer'>) { return property.plotOffer ? property.plotOffer.minGaj + '-' + property.plotOffer.maxGaj + ' gaj' : property.area > 0 ? property.area.toLocaleString('en-IN') + ' sq.ft' : 'Contact for available sizes'; }

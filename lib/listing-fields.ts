import { applyCompanyContact, companyEmail } from './company-contact.ts';
import type { Property } from './properties.ts';
import { isJaipurCity } from './service-area.ts';
import { areaToSquareFeet, draftPropertyPricing } from './property-pricing.ts';

export type ListingDraft = Record<string, string>;
export type ListingDetails = { values: Record<string, string | number>; photos: string[]; amenities: string[]; furnishingItems: string[]; hiddenFields?: string[] };
export type ListingContact = { name: string; email: string; phone: string };
export type ListingField = {
  key: string; label: string; step: number; section: string;
  kind?: 'text' | 'number' | 'select' | 'date' | 'textarea' | 'email' | 'tel' | 'url' | 'checkbox';
  options?: readonly string[]; required?: boolean; min?: number; max?: number; integer?: boolean;
  minLength?: number; maxLength?: number; default?: string; detail?: boolean; money?: boolean;
  hint?: string; when?: (draft: ListingDraft) => boolean;
};
const home = (d: ListingDraft) => d.type !== 'Plot';
const plot = (d: ListingDraft) => d.type === 'Plot';
const sale = (d: ListingDraft) => d.purpose === 'Buy';
const rent = (d: ListingDraft) => d.purpose === 'Rent';
export const listingSteps = ['Property', 'Space & features', 'Price & terms', 'Photos & story', 'Review & publish'];
export const amenityOptions = ['Lift', 'Security', 'CCTV', 'Gym', 'Swimming pool', 'Clubhouse', 'Park', 'Children play area', 'Visitor parking', 'Intercom', 'Fire safety', 'Rainwater harvesting', 'Solar panels', 'Waste disposal'] as const;
export const plotAmenityOptions = ['Road access', 'Electricity connection', 'Water connection', 'Drainage', 'Street lighting', 'Gated community'] as const;
export const furnishingOptions = ['Beds', 'Wardrobes', 'Sofa', 'Dining table', 'Air conditioning', 'Refrigerator', 'Washing machine', 'TV', 'Geyser', 'Modular kitchen'] as const;
const facing = ['North', 'South', 'East', 'West', 'North-east', 'North-west', 'South-east', 'South-west'];
export const listingFields: ListingField[] = [
  { key: 'semiFurnishedPrice', label: 'Semi-furnished sale price (INR, optional)', step: 2, section: 'Price & terms', kind: 'number', min: 1, max: 100000000000, when: d => home(d) && sale(d), detail: true },
  { key: 'fullyFurnishedPrice', label: 'Fully furnished sale price (INR, optional)', step: 2, section: 'Price & terms', kind: 'number', min: 1, max: 100000000000, when: d => home(d) && sale(d), detail: true },
  { key: 'purpose', label: 'Listing purpose', step: 0, section: 'Your listing', kind: 'select', options: ['Buy', 'Rent'], required: true, default: 'Buy', hint: 'Choose Sale to find a buyer, or Rent to find a tenant.' },
  { key: 'type', label: 'Property type', step: 0, section: 'Your listing', kind: 'select', options: ['Apartment', 'Villa', 'Independent House', 'Plot'], required: true, default: 'Apartment' },
  { key: 'listedBy', label: 'You are listing as', step: 0, section: 'Your listing', kind: 'select', options: ['Owner', 'Agent', 'Builder'], required: true, detail: true },
  { key: 'title', label: 'Listing title', step: 0, section: 'Your listing', required: true, minLength: 4, maxLength: 100, hint: 'Use a clear name, configuration and locality.' },
  { key: 'city', label: 'City', step: 0, section: 'Location', required: true, default: 'Jaipur' },
  { key: 'locality', label: 'Locality / neighbourhood', step: 0, section: 'Location', required: true, minLength: 2, maxLength: 100 },
  { key: 'projectName', label: 'Society / project / building name', step: 0, section: 'Location', maxLength: 120, detail: true },
  { key: 'pincode', label: 'PIN code', step: 0, section: 'Location', required: true, maxLength: 6, detail: true },
  { key: 'landmark', label: 'Nearby landmark', step: 0, section: 'Location', maxLength: 140, detail: true },
  { key: 'publicAddress', label: 'Public location description', step: 0, section: 'Location', maxLength: 240, detail: true, hint: 'Optional and publicly visible. Leave out private flat/house numbers if you prefer.' },
  { key: 'area', label: 'Listed area', step: 1, section: 'Area & measurements', kind: 'number', required: true, min: 1, max: 10000000 },
  { key: 'areaUnit', label: 'Area unit', step: 1, section: 'Area & measurements', kind: 'select', options: ['Sq.ft', 'Sq.yd', 'Gaj (sq.yd)', 'Sq.m'], required: true, default: 'Sq.ft', detail: true },
  { key: 'areaKind', label: 'Area measurement', step: 1, section: 'Area & measurements', kind: 'select', options: ['Carpet area', 'Built-up area', 'Super built-up area'], required: true, when: home, detail: true },
  { key: 'carpetArea', label: 'Carpet area (same selected unit)', step: 1, section: 'Area & measurements', kind: 'number', min: 1, max: 10000000, when: home, detail: true },
  { key: 'builtUpArea', label: 'Built-up area (same selected unit)', step: 1, section: 'Area & measurements', kind: 'number', min: 1, max: 10000000, when: home, detail: true },
  { key: 'beds', label: 'Bedrooms (0 for studio)', step: 1, section: 'Rooms & building', kind: 'number', min: 0, max: 50, integer: true, required: true, when: home },
  { key: 'baths', label: 'Bathrooms', step: 1, section: 'Rooms & building', kind: 'number', min: 1, max: 50, integer: true, required: true, when: home },
  { key: 'balconies', label: 'Balconies', step: 1, section: 'Rooms & building', kind: 'number', min: 0, max: 20, integer: true, required: true, when: home, detail: true },
  { key: 'floor', label: 'Floor number (0 = ground)', step: 1, section: 'Rooms & building', kind: 'number', min: 0, max: 200, integer: true, required: true, when: d => d.type === 'Apartment', detail: true },
  { key: 'totalFloors', label: 'Total floors in building', step: 1, section: 'Rooms & building', kind: 'number', min: 1, max: 200, integer: true, required: true, when: home, detail: true },
  { key: 'furnishing', label: 'Furnishing', step: 1, section: 'Features & facilities', kind: 'select', options: ['Unfurnished', 'Semi furnished', 'Fully furnished'], required: true, when: home, detail: true },
  { key: 'coveredParking', label: 'Covered parking spaces', step: 1, section: 'Features & facilities', kind: 'number', min: 0, max: 20, integer: true, required: true, when: home, detail: true },
  { key: 'openParking', label: 'Open parking spaces', step: 1, section: 'Features & facilities', kind: 'number', min: 0, max: 20, integer: true, required: true, when: home, detail: true },
  { key: 'facing', label: 'Main entrance / plot facing', step: 1, section: 'Features & facilities', kind: 'select', options: facing, detail: true },
  { key: 'flooring', label: 'Flooring', step: 1, section: 'Features & facilities', kind: 'select', options: ['Marble', 'Vitrified tiles', 'Wooden', 'Granite', 'Cement', 'Other'], when: home, detail: true },
  { key: 'waterSupply', label: 'Water supply', step: 1, section: 'Features & facilities', kind: 'select', options: ['Municipal', 'Borewell', 'Municipal & borewell', 'Other'], detail: true },
  { key: 'powerBackup', label: 'Power backup', step: 1, section: 'Features & facilities', kind: 'select', options: ['None', 'Partial', 'Full'], when: home, detail: true },
  { key: 'landUse', label: 'Listed land use', step: 1, section: 'Plot details', kind: 'select', options: ['Residential', 'Commercial', 'Agricultural', 'Other'], required: true, when: plot, detail: true },
  { key: 'plotLength', label: 'Plot length (feet)', step: 1, section: 'Plot details', kind: 'number', min: 1, max: 100000, when: plot, detail: true },
  { key: 'plotWidth', label: 'Plot width (feet)', step: 1, section: 'Plot details', kind: 'number', min: 1, max: 100000, when: plot, detail: true },
  { key: 'roadWidth', label: 'Access road width (feet)', step: 1, section: 'Plot details', kind: 'number', min: 1, max: 1000, when: plot, detail: true },
  { key: 'openSides', label: 'Open sides', step: 1, section: 'Plot details', kind: 'number', min: 1, max: 4, integer: true, when: plot, detail: true },
  { key: 'boundaryWall', label: 'Boundary wall', step: 1, section: 'Plot details', kind: 'select', options: ['Yes', 'No'], when: plot, detail: true },
  { key: 'cornerPlot', label: 'Corner plot', step: 1, section: 'Plot details', kind: 'select', options: ['Yes', 'No'], when: plot, detail: true },
  { key: 'approvedBy', label: 'Approval authority / reference (if known)', step: 1, section: 'Plot details', maxLength: 140, when: plot, detail: true, hint: 'Seller-declared information; GD Homes does not verify approvals.' },
  { key: 'price', label: 'Asking sale price / monthly rent (INR)', step: 2, section: 'Price & charges', kind: 'number', min: 1, max: 100000000000, required: true, money: true },
  { key: 'priceNegotiable', label: 'Price negotiable', step: 2, section: 'Price & charges', kind: 'select', options: ['Yes', 'No'], required: true, detail: true },
  { key: 'maintenance', label: 'Maintenance per month (INR)', step: 2, section: 'Price & charges', kind: 'number', min: 0, max: 10000000, detail: true, money: true },
  { key: 'maintenanceTerms', label: 'Maintenance charges', step: 2, section: 'Price & charges', kind: 'select', options: ['Included in displayed price', 'Extra', 'Not applicable'], detail: true },
  { key: 'brokerage', label: 'Brokerage / service fee (INR)', step: 2, section: 'Price & charges', kind: 'number', min: 0, max: 100000000, detail: true, money: true, hint: 'Enter 0 for no brokerage; leave blank if not specified.' },
  { key: 'transactionType', label: 'Transaction type', step: 2, section: 'Sale & possession', kind: 'select', options: ['New property', 'Resale'], required: true, when: sale, detail: true },
  { key: 'ownership', label: 'Ownership type', step: 2, section: 'Sale & possession', kind: 'select', options: ['Freehold', 'Leasehold', 'Co-operative society', 'Power of attorney', 'Other'], required: true, when: sale, detail: true },
  { key: 'constructionStatus', label: 'Construction status', step: 2, section: 'Sale & possession', kind: 'select', options: ['Ready to move', 'Under construction'], required: true, when: d => sale(d) && home(d), detail: true },
  { key: 'possessionDate', label: 'Expected possession date', step: 2, section: 'Sale & possession', kind: 'date', required: true, when: d => sale(d) && home(d) && isListingFieldEnabled(d, 'constructionStatus') && d.constructionStatus === 'Under construction', detail: true },
  { key: 'propertyAge', label: 'Age of property', step: 2, section: 'Condition & availability', kind: 'select', options: ['New construction', 'Less than 1 year', '1-5 years', '5-10 years', '10-20 years', '20+ years'], required: true, when: d => home(d) && (rent(d) || !isListingFieldEnabled(d, 'constructionStatus') || d.constructionStatus === 'Ready to move'), detail: true },
  { key: 'reraStatus', label: 'RERA information', step: 2, section: 'Sale & possession', kind: 'select', options: ['Registered', 'Not applicable', 'Not provided'], required: true, when: sale, detail: true, hint: 'A declaration only. Buyers should verify registration and applicability independently.' },
  { key: 'reraNumber', label: 'RERA registration number', step: 2, section: 'Sale & possession', required: true, maxLength: 100, when: d => sale(d) && isListingFieldEnabled(d, 'reraStatus') && d.reraStatus === 'Registered', detail: true },
  { key: 'bookingAmount', label: 'Booking amount (INR)', step: 2, section: 'Sale & possession', kind: 'number', min: 0, max: 100000000000, when: sale, detail: true, money: true },
  { key: 'securityDeposit', label: 'Refundable security deposit (INR)', step: 2, section: 'Rental terms', kind: 'number', min: 0, max: 100000000, required: true, when: rent, detail: true, money: true },
  { key: 'availability', label: 'Available from', step: 2, section: 'Rental terms', kind: 'select', options: ['Immediately', 'From a date'], required: true, when: rent, detail: true },
  { key: 'availableFrom', label: 'Availability date', step: 2, section: 'Rental terms', kind: 'date', required: true, when: d => rent(d) && isListingFieldEnabled(d, 'availability') && d.availability === 'From a date', detail: true },
  { key: 'leaseMonths', label: 'Lease duration (months)', step: 2, section: 'Rental terms', kind: 'number', min: 1, max: 120, integer: true, required: true, when: rent, detail: true },
  { key: 'lockInMonths', label: 'Lock-in period (months)', step: 2, section: 'Rental terms', kind: 'number', min: 0, max: 120, integer: true, when: rent, detail: true },
  { key: 'noticeMonths', label: 'Notice period (months)', step: 2, section: 'Rental terms', kind: 'number', min: 0, max: 24, integer: true, when: rent, detail: true },
  { key: 'preferredTenants', label: 'Suitable for', step: 2, section: 'Rental terms', kind: 'select', options: ['Anyone', 'Family', 'Working professionals', 'Students', 'Company'], required: true, when: d => rent(d) && home(d), detail: true },
  { key: 'pets', label: 'Pets', step: 2, section: 'Rental terms', kind: 'select', options: ['Allowed', 'Not allowed', 'Discuss with advertiser'], when: d => rent(d) && home(d), detail: true },
  { key: 'image', label: 'Cover photo URL', step: 3, section: 'Photos', kind: 'url', required: true, maxLength: 2000, hint: 'Upload images below or use a public HTTPS image URL. The first photo is the cover.' },
  { key: 'gallery', label: 'Additional photo URLs', step: 3, section: 'Photos', kind: 'textarea', maxLength: 22000, hint: 'One public HTTPS URL per line. Up to 12 photos including the cover. You can also upload multiple images below.' },
  { key: 'description', label: 'About the property', step: 3, section: 'Your property story', kind: 'textarea', required: true, minLength: 40, maxLength: 5000, hint: 'Describe layout, condition, facilities, surroundings and any important terms accurately.' },
  { key: 'brochureUrl', label: 'Brochure URL (PDF)', step: 3, section: 'Brochure', maxLength: 2000, hint: 'Upload a PDF below, or paste an HTTPS PDF URL.' },
  { key: 'dealerPublic', label: 'Display the dealer contact details below publicly so customers can contact directly.', step: 4, section: 'Public dealer profile', kind: 'checkbox' },
  { key: 'dealerName', label: 'Dealer name', step: 4, section: 'Public dealer profile', required: true, maxLength: 100, when: d => d.dealerPublic === 'yes' },
  { key: 'dealerCompany', label: 'Agency / company', step: 4, section: 'Public dealer profile', maxLength: 120, when: d => d.dealerPublic === 'yes' },
  { key: 'dealerPhone', label: 'Public phone (include country code)', step: 4, section: 'Public dealer profile', kind: 'tel', required: true, maxLength: 20, when: d => d.dealerPublic === 'yes' },
  { key: 'dealerWhatsapp', label: 'WhatsApp (include country code)', step: 4, section: 'Public dealer profile', kind: 'tel', maxLength: 20, when: d => d.dealerPublic === 'yes' },
  { key: 'dealerEmail', label: 'Public email', step: 4, section: 'Public dealer profile', kind: 'email', maxLength: 200, when: d => d.dealerPublic === 'yes' },
  { key: 'dealerAddress', label: 'Office / service area', step: 4, section: 'Public dealer profile', maxLength: 240, when: d => d.dealerPublic === 'yes' },
  { key: 'contactName', label: 'Your name', step: 4, section: 'Private contact details', required: true, minLength: 2, maxLength: 100 },
  { key: 'contactEmail', label: 'Email address', step: 4, section: 'Private contact details', kind: 'email', required: true, maxLength: 200 },
  { key: 'contactPhone', label: 'Phone number', step: 4, section: 'Private contact details', kind: 'tel', required: true, maxLength: 20 },
  { key: 'authorityConfirmed', label: 'I own this property or have permission to advertise it, and the details are accurate.', step: 4, section: 'Before publishing', kind: 'checkbox', required: true },
  { key: 'photoRightsConfirmed', label: 'I have permission to publish these photos, which represent this property.', step: 4, section: 'Before publishing', kind: 'checkbox', required: true },
];

export function newListingDraft(): ListingDraft {
  return { ...Object.fromEntries(listingFields.map(field => [field.key, field.default ?? ''])), latitude: '', longitude: '', amenities: '', furnishingItems: '', hiddenFields: '', dealerPublic: 'yes', dealerName: 'GD Homes', dealerCompany: 'GD Homes', dealerPhone: '+919828325258', dealerWhatsapp: '+919828325258', dealerEmail: companyEmail };
}
export function canToggleListingField(key: string) {
  return key === 'amenities' || key === 'furnishingItems' || listingFields.some(field => field.key === key && field.detail && !['areaUnit', 'areaKind'].includes(key));
}
export function isListingFieldEnabled(draft: ListingDraft, key: string) { return !splitChoices(draft.hiddenFields || '').includes(key); }
export function activeListingFields(draft: ListingDraft, step?: number, includeDisabled = false) {
  return listingFields.filter(field => (step === undefined || field.step === step) && (!field.when || field.when(draft)) && (includeDisabled || isListingFieldEnabled(draft, field.key)));
}
export function splitChoices(value: string) { return value.split('|').filter(Boolean); }
export const toSquareFeet = areaToSquareFeet;
export function validPhotoUrl(value: string) {
  if (/^\/api\/property-media\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(value)) return true;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; } catch { return false; }
}
export function listingPhotos(draft: ListingDraft) { return [...new Set([draft.image, ...draft.gallery.split(/\r?\n/)].map(value => value.trim()).filter(Boolean))]; }

export function validateListing(draft: ListingDraft, step?: number): Record<string, string> {
  const errors: Record<string, string> = {};
  const checkStep = (n: number) => step === undefined || step === n;
  for (const field of activeListingFields(draft, step)) {
    const value = draft[field.key]?.trim() ?? '';
    if (!value) { if (field.required) errors[field.key] = `Please enter ${field.label.toLowerCase()}.`; continue; }
    if (field.kind === 'checkbox' && value !== 'yes') errors[field.key] = 'Please confirm before publishing.';
    else if (field.options && !field.options.includes(value)) errors[field.key] = `Choose a valid ${field.label.toLowerCase()}.`;
    else if (field.kind === 'number') {
      const number = Number(value);
      if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) || !Number.isFinite(number) || number < (field.min ?? 0) || number > (field.max ?? Number.MAX_SAFE_INTEGER) || (field.integer && !Number.isInteger(number))) errors[field.key] = `Enter a valid ${field.label.toLowerCase()}${field.integer ? ' (whole number)' : ''}.`;
    } else if (value.length < (field.minLength ?? 0) || value.length > (field.maxLength ?? 240)) errors[field.key] = `${field.label} must be ${field.minLength ?? 1}-${field.maxLength ?? 240} characters.`;
    else if (field.kind === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)) errors[field.key] = 'Choose a valid date.';
    else if (field.kind === 'url' && !validPhotoUrl(value)) errors[field.key] = 'Use an uploaded image or a public HTTPS photo URL.';
  }
  if (checkStep(0)) {
    if (!isJaipurCity(draft.city)) errors.city = 'GD Homes currently accepts Jaipur properties only.';
    if (isListingFieldEnabled(draft, 'pincode') && !/^[1-9]\d{5}$/.test(draft.pincode)) errors.pincode = 'Enter a valid 6-digit Indian PIN code.';
    const lat = draft.latitude, lng = draft.longitude;
    if (Boolean(lat) !== Boolean(lng) || (lat && (!Number.isFinite(Number(lat)) || Math.abs(Number(lat)) > 90 || !Number.isFinite(Number(lng)) || Math.abs(Number(lng)) > 180))) errors.latitude = 'Enter both valid latitude and longitude, or leave both blank.';
  }
  if (checkStep(1)) {
    if (draft.type === 'Apartment' && isListingFieldEnabled(draft, 'floor') && isListingFieldEnabled(draft, 'totalFloors') && Number(draft.floor) > Number(draft.totalFloors)) errors.floor = 'Floor number cannot exceed total floors.';
    if (home(draft) && isListingFieldEnabled(draft, 'carpetArea') && isListingFieldEnabled(draft, 'builtUpArea') && draft.carpetArea && draft.builtUpArea && Number(draft.carpetArea) > Number(draft.builtUpArea)) errors.carpetArea = 'Carpet area cannot exceed built-up area.';
    if (home(draft) && isListingFieldEnabled(draft, 'carpetArea') && draft.areaKind === 'Built-up area' && draft.carpetArea && Number(draft.carpetArea) > Number(draft.area)) errors.carpetArea = 'Carpet area cannot exceed the listed built-up area.';
    if (home(draft) && isListingFieldEnabled(draft, 'builtUpArea') && draft.areaKind === 'Carpet area' && draft.builtUpArea && Number(draft.area) > Number(draft.builtUpArea)) errors.area = 'Listed carpet area cannot exceed built-up area.';
    if (plot(draft) && isListingFieldEnabled(draft, 'plotLength') && isListingFieldEnabled(draft, 'plotWidth') && Boolean(draft.plotLength) !== Boolean(draft.plotWidth)) errors.plotLength = 'Enter both plot length and width, or leave both blank.';
    if (toSquareFeet(Number(draft.area), draft.areaUnit) > 10000000) errors.area = 'Listed area must not exceed 10,000,000 sq.ft.';
    const amenities = splitChoices(draft.amenities);
    if (isListingFieldEnabled(draft, 'amenities') && amenities.some(value => !new Set<string>(plot(draft) ? plotAmenityOptions : amenityOptions).has(value))) errors.amenities = 'Select amenities from the available options.';
    if (isListingFieldEnabled(draft, 'furnishingItems') && home(draft) && (draft.furnishing !== 'Unfurnished' || !isListingFieldEnabled(draft, 'furnishing')) && splitChoices(draft.furnishingItems).some(value => !new Set<string>(furnishingOptions).has(value))) errors.furnishingItems = 'Select valid furnishing items.';
  }
  if (checkStep(2)) {
    const total = draftPropertyPricing(draft).totalPrice;
    if (!Number.isFinite(total) || total < 1 || total > 100000000000) errors.price = 'Enter a valid price. The total price or monthly rent must be between INR 1 and 100,000,000,000.';
    if (sale(draft) && isListingFieldEnabled(draft, 'bookingAmount') && draft.bookingAmount && Number(draft.bookingAmount) > total) errors.bookingAmount = 'Booking amount cannot exceed the total asking price.';
    if (rent(draft)) for (const key of ['lockInMonths', 'noticeMonths']) if (isListingFieldEnabled(draft, key) && isListingFieldEnabled(draft, 'leaseMonths') && draft[key] && Number(draft[key]) > Number(draft.leaseMonths)) errors[key] = 'This period cannot exceed the lease duration.';
  }
  if (checkStep(3)) {
    if (draft.brochureUrl && !/^\/api\/property-media\/[a-f0-9-]{36}\.pdf$/.test(draft.brochureUrl) && !/^https:\/\/[^\s]+\.pdf(?:[?#].*)?$/i.test(draft.brochureUrl)) errors.brochureUrl = 'Use an uploaded PDF or HTTPS PDF URL.';
    const photos = listingPhotos(draft);
    if (photos.length > 12 || photos.some(url => !validPhotoUrl(url))) errors.gallery = 'Use up to 12 uploaded images or valid HTTPS photo URLs.';
  }
  if (checkStep(4)) {
    if (draft.dealerPublic === 'yes') {
      for (const key of ['dealerPhone', 'dealerWhatsapp']) if ((key === 'dealerPhone' || draft[key]) && !/^\+?[1-9]\d{6,14}$/.test(draft[key].replace(/[\s()-]/g, ''))) errors[key] = 'Enter a valid phone including country code (e.g. +91...).';
      if (draft.dealerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.dealerEmail)) errors.dealerEmail = 'Enter a valid public email.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.contactEmail)) errors.contactEmail = 'Enter a valid email address.';
    if (!/^[+\d\s()-]{7,20}$/.test(draft.contactPhone) || draft.contactPhone.replace(/\D/g, '').length < 7) errors.contactPhone = 'Enter a valid phone number.';
  }
  return errors;
}

export function parsePropertySubmission(body: unknown): { ok: false; errors: Record<string, string> } | { ok: true; property: Omit<Property, 'id' | 'featured'>; contact: ListingContact } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, errors: { form: 'Submit a valid property listing.' } };
  const input = body as Record<string, unknown>;
  // No defaults here: direct API callers must supply required values explicitly.
  const draft: ListingDraft = {};
  const errors: Record<string, string> = {};
  for (const key of [...listingFields.map(field => field.key), 'latitude', 'longitude', 'amenities', 'furnishingItems', 'hiddenFields']) {
    const value = input[key];
    if (value == null) draft[key] = '';
    else if (typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value))) draft[key] = String(value).trim();
    else { draft[key] = ''; errors[key] = 'Use a valid text or numeric value.'; }
  }
  Object.assign(errors, validateListing(draft));
  const hiddenFields = [...new Set(splitChoices(draft.hiddenFields))];
  if (hiddenFields.some(key => !canToggleListingField(key))) errors.hiddenFields = 'Only additional public specifications can be switched off.';
  if (Object.keys(errors).length) return { ok: false, errors };
  const values: ListingDetails['values'] = { areaValue: Number(draft.area), areaUnit: draft.areaUnit, areaKind: plot(draft) ? 'Plot area' : draft.areaKind };
  for (const field of activeListingFields(draft)) if (field.detail && draft[field.key] !== '') values[field.key] = field.kind === 'number' ? Number(draft[field.key]) : draft[field.key];
  const property: Omit<Property, 'id' | 'featured'> = {
    title: draft.title, purpose: draft.purpose as 'Buy' | 'Rent', type: draft.type, city: 'Jaipur', locality: draft.locality,
    price: draftPropertyPricing(draft).totalPrice, area: toSquareFeet(Number(draft.area), draft.areaUnit), beds: plot(draft) ? 0 : Number(draft.beds), baths: plot(draft) ? 0 : Number(draft.baths), image: draft.image, description: draft.description,
    details: { values, photos: listingPhotos(draft), hiddenFields, amenities: isListingFieldEnabled(draft, 'amenities') ? splitChoices(draft.amenities) : [], furnishingItems: isListingFieldEnabled(draft, 'furnishingItems') && home(draft) && (draft.furnishing !== 'Unfurnished' || !isListingFieldEnabled(draft, 'furnishing')) ? splitChoices(draft.furnishingItems) : [] },
  };
  if (draft.brochureUrl) property.brochure = { url: draft.brochureUrl, name: 'Property brochure' };
  if (draft.dealerPublic === 'yes') property.dealer = { name: draft.dealerName, company: draft.dealerCompany || undefined, phone: draft.dealerPhone.replace(/[\s()-]/g, ''), whatsapp: draft.dealerWhatsapp.replace(/[\s()-]/g, '') || undefined, email: draft.dealerEmail || undefined, address: draft.dealerAddress || undefined };
  if (plot(draft)) property.pricing = { basis: 'per-gaj', ratePerGaj: Number(draft.price) };
  if (draft.latitude && draft.longitude) { property.latitude = Number(draft.latitude); property.longitude = Number(draft.longitude); }
  return { ok: true, property: applyCompanyContact(property), contact: { name: draft.contactName, email: draft.contactEmail, phone: draft.contactPhone } };
}

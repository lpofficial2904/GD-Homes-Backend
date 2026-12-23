import type {EnquiryRequest} from './enquiry-request.ts';
﻿import type { LeadAttribution } from './lead-attribution.ts';
import { storageMode } from './storage-config.ts';
import { applyCompanyContact } from './company-contact.ts';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { seedProperties, type Property } from './properties.ts';
import type { ListingContact } from './listing-fields.ts';
import type { PropertyEnquirySnapshot } from './property-enquiry-message.ts';
import { ensureReadableReferences } from './readable-references.ts';
export type EnquiryEmailDelivery = { status: 'pending' | 'sent' | 'failed' | 'not_configured'; recipient?: string; messageId?: string; attemptedAt?: string; errorCode?: string };
export type Enquiry = { request?:EnquiryRequest; attribution?: LeadAttribution; status?: 'new' | 'contacted' | 'site_visit' | 'closed'; notes?: string; updatedAt?: string; id: string; reference?: string; propertyId: string | null; enquiryType?: 'general' | 'property'; propertySnapshot?: PropertyEnquirySnapshot; purpose?: 'Buy' | 'Sell' | 'Rent'; location?: string; name: string; email: string; phone: string; message: string; createdAt: string; emailDelivery?: EnquiryEmailDelivery };
export type Store = { deletedProperties?: { id: string; reference?: string }[]; properties: Property[]; enquiries: Enquiry[]; listingContacts?: Record<string, ListingContact> };
const directory = path.join(process.cwd(), 'data');
const filename = path.join(directory, 'gd-homes.json');
let queue: Promise<unknown> = Promise.resolve();
export async function readStore(): Promise<Store> {
  if (storageMode() === 'mongodb') return (await import('./mongo-store.ts')).readMongoStore();
  try {
    const data: Store = JSON.parse(await readFile(filename, 'utf8'));
    // Upgrade only known sample records. Never invent coordinates for an owner's listing.
    data.properties = data.properties.map(property => {
      const seed = seedProperties.find(sample => sample.id === property.id);
      if (!seed || property.updatedAt) return property;
      const updated = { ...property };
      if (property.latitude === undefined && property.longitude === undefined) {
        updated.latitude = seed.latitude;
        updated.longitude = seed.longitude;
      }
      // Only known sample records migrate away from their original remote photos.
      if (property.image.startsWith('https://images.unsplash.com/')) updated.image = seed.image;
      return updated;
    });
    for (const sample of seedProperties) {
      if (!data.deletedProperties?.some(property => property.id === sample.id) && !data.properties.some(property => property.id === sample.id)) data.properties.push(sample);
    }
    data.properties.forEach(applyCompanyContact);
    ensureReadableReferences(data);
    return data;
  }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; const data = { properties: seedProperties.map(property => ({ ...property })), enquiries: [] }; data.properties.forEach(applyCompanyContact); ensureReadableReferences(data); return data; }
}
export function updateStore<T>(mutate: (data: Store) => T): Promise<T> {
  if (storageMode() === 'mongodb') return import('./mongo-store.ts').then(module => module.updateMongoStore(mutate));
  const operation = queue.then(async () => {
    const data = await readStore();
    const result = mutate(data);
    data.properties.forEach(applyCompanyContact);
    await mkdir(directory, { recursive: true });
    await writeFile(`${filename}.tmp`, JSON.stringify(data, null, 2), 'utf8');
    await rename(`${filename}.tmp`, filename);
    return result;
  });
  queue = operation.catch(() => {});
  return operation;
}

import type { Store } from './store.ts';

export function validateMigrationData(input: unknown): Store {
  if (!input || typeof input !== 'object') throw new Error('The migration source must be a store JSON object.');
  const data = input as Store;
  if (!Array.isArray(data.properties) || !Array.isArray(data.enquiries)) throw new Error('The source must contain properties and enquiries arrays.');
  if (data.deletedProperties !== undefined && !Array.isArray(data.deletedProperties)) throw new Error('The deleted properties history must be an array.');
  for (const rows of [data.properties, data.enquiries, data.deletedProperties || []]) {
    if (rows.some(row => !row || typeof row.id !== 'string' || !row.id.length || row.id.length > 200 || ['__proto__', 'constructor', 'prototype'].includes(row.id) || row.id.startsWith('$') || row.id.includes('\0')) || new Set(rows.map(row => row.id)).size !== rows.length) throw new Error('Migration record IDs must be valid and unique.');
  }
  if (data.properties.some(property => typeof property.title !== 'string' || typeof property.image !== 'string') || data.enquiries.some(enquiry => typeof enquiry.name !== 'string' || typeof enquiry.email !== 'string')) throw new Error('The source contains incomplete property or enquiry records.');
  if (data.listingContacts && (typeof data.listingContacts !== 'object' || Array.isArray(data.listingContacts))) throw new Error('Private listing contacts must be an object.');
  return structuredClone({ properties: data.properties, enquiries: data.enquiries, listingContacts: data.listingContacts || {}, deletedProperties: data.deletedProperties || [] });
}

/** Inserts missing records only; a rerun never overwrites newer database edits. */
export function mergeMigrationData(target: Store, input: Store) {
  const deleted = new Set([...(target.deletedProperties || []), ...(input.deletedProperties || [])].map(row => row.id));
  const propertyIds = new Set(target.properties.map(row => row.id));
  const enquiryIds = new Set(target.enquiries.map(row => row.id));
  const refs = new Map([...target.properties, ...(target.deletedProperties || [])].filter(row => row.reference).map(row => [row.reference, row.id]));
  const added = { properties: 0, enquiries: 0, contacts: 0, deleted: 0 };
  for (const property of input.properties) if (!propertyIds.has(property.id) && !deleted.has(property.id)) {
    if (property.reference && refs.has(property.reference) && refs.get(property.reference) !== property.id) throw new Error('A property reference conflicts with an existing database record. Resolve the source before importing.');
    target.properties.push(structuredClone(property)); propertyIds.add(property.id); if (property.reference) refs.set(property.reference, property.id); added.properties++;
  }
  for (const enquiry of input.enquiries) if (!enquiryIds.has(enquiry.id)) {
    if (enquiry.reference && target.enquiries.some(row => row.reference === enquiry.reference && row.id !== enquiry.id)) throw new Error('An enquiry reference conflicts with an existing database record.');
    target.enquiries.push(structuredClone(enquiry)); enquiryIds.add(enquiry.id); added.enquiries++;
  }
  target.listingContacts ??= {};
  for (const [id, contact] of Object.entries(input.listingContacts || {})) if (!(id in target.listingContacts) && propertyIds.has(id) && !deleted.has(id)) { target.listingContacts[id] = structuredClone(contact); added.contacts++; }
  target.deletedProperties ??= [];
  const knownDeleted = new Set(target.deletedProperties.map(row => row.id));
  for (const row of input.deletedProperties || []) if (!knownDeleted.has(row.id) && !propertyIds.has(row.id)) { target.deletedProperties.push(structuredClone(row)); knownDeleted.add(row.id); added.deleted++; }
  return added;
}

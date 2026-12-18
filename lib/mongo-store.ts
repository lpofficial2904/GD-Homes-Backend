import type { ClientSession, Db, Document, Collection, AnyBulkWriteOperation } from 'mongodb';
import { getMongoClient, getMongoDatabase, ensureMongoSchema } from './mongodb.ts';
import type { Store } from './store.ts';
import { applyCompanyContact } from './company-contact.ts';
import { ensureReadableReferences } from './readable-references.ts';

type Row = Document & { _id: string; _order?: number };
function unpack<T>(document: Row): T { const { _id, _order, ...value } = document; void _id; void _order; return value as T; }
async function snapshot(db: Db, session: ClientSession): Promise<Store> {
  const options = { session };
  // MongoDB sessions do not support concurrent transaction operations.
  const properties = await db.collection<Row>('properties').find({}, options).sort({ _order: 1 }).toArray();
  const enquiries = await db.collection<Row>('enquiries').find({}, options).sort({ _order: 1 }).toArray();
  const contacts = await db.collection<Row>('listing_contacts').find({}, options).toArray();
  const deleted = await db.collection<Row>('deleted_properties').find({}, options).toArray();
  const listingContacts: NonNullable<Store['listingContacts']> = {};
  for (const row of contacts) listingContacts[row._id] = unpack(row);
  return { properties: properties.map(row => unpack(row)), enquiries: enquiries.map(row => unpack(row)), listingContacts, deletedProperties: deleted.map(row => unpack(row)) };
}
function normalize(data: Store) { data.properties.forEach(applyCompanyContact); ensureReadableReferences(data); return data; }
export async function readMongoStore(): Promise<Store> {
  const client = await getMongoClient(), db = await getMongoDatabase();
  return client.withSession(session => session.withTransaction(async () => normalize(await snapshot(db, session)), { readConcern: { level: 'snapshot' }, readPreference: 'primary' }));
}
async function syncRows(collection: Collection<Row>, before: Row[], after: Row[], session: ClientSession) {
  const old = new Map(before.map(row => [row._id, JSON.stringify(row)]));
  const ids = new Set(after.map(row => row._id));
  if (ids.size !== after.length) throw new Error('Duplicate record IDs cannot be stored.');
  const operations: AnyBulkWriteOperation<Row>[] = [];
  const removed = before.filter(row => !ids.has(row._id)).map(row => row._id);
  if (removed.length) operations.push({ deleteMany: { filter: { _id: { $in: removed } } } });
  for (const row of after) if (old.get(row._id) !== JSON.stringify(row)) operations.push({ replaceOne: { filter: { _id: row._id }, replacement: row, upsert: true } });
  if (operations.length) await collection.bulkWrite(operations, { session, ordered: true });
}
const rows = (items: { id: string }[]): Row[] => items.map((item, index) => ({ ...item, _id: item.id, _order: index }));
const contacts = (data: Store): Row[] => Object.entries(data.listingContacts || {}).map(([id, contact]) => ({ ...contact, _id: id }));
export async function updateMongoStore<T>(mutate: (data: Store) => T): Promise<T> {
  await ensureMongoSchema();
  const client = await getMongoClient(), db = await getMongoDatabase();
  return client.withSession(session => session.withTransaction(async () => {
    // A shared metadata write serializes reference allocation and prevents lost
    // updates when different VPS workers mutate the same catalogue concurrently.
    await db.collection<{ _id: string; version: number }>('metadata').updateOne({ _id: 'state' }, { $inc: { version: 1 } }, { session });
    const before = await snapshot(db, session);
    const data = normalize(structuredClone(before));
    const result = mutate(data);
    normalize(data);
    await syncRows(db.collection<Row>('properties'), rows(before.properties), rows(data.properties), session);
    await syncRows(db.collection<Row>('enquiries'), rows(before.enquiries), rows(data.enquiries), session);
    await syncRows(db.collection<Row>('listing_contacts'), contacts(before), contacts(data), session);
    await syncRows(db.collection<Row>('deleted_properties'), rows(before.deletedProperties || []), rows(data.deletedProperties || []), session);
    return result;
  }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, readPreference: 'primary' }));
}

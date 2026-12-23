import { MongoClient, type Db } from 'mongodb';
import { setServers } from 'node:dns';

let connection: Promise<MongoClient> | undefined;
export function mongoDatabaseName() {
  const name = process.env.MONGODB_DB?.trim() || 'gdhomes';
  if (!/^[A-Za-z0-9_-]{1,63}$/.test(name)) throw new Error('Use a valid MONGODB_DB name.');
  return name;
}
export async function getMongoClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri || !/^mongodb(?:\+srv)?:\/\//.test(uri)) throw new Error('Set a valid MONGODB_URI in backend/.env.');
  if (!connection) {
    const dnsServers = process.env.MONGODB_DNS_SERVERS?.split(',').map(value => value.trim()).filter(Boolean);
    if (dnsServers?.length) setServers(dnsServers);
    const client = new MongoClient(uri, { appName: 'GD Homes', ignoreUndefined: true, maxPoolSize: 10, minPoolSize: 0, serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000, socketTimeoutMS: 30000, retryWrites: true });
    connection = client.connect().catch(async error => { connection = undefined; await client.close().catch(() => {}); throw error; });
  }
  return connection;
}
export async function getMongoDatabase(): Promise<Db> { return (await getMongoClient()).db(mongoDatabaseName()); }
export async function closeMongo() { const pending = connection; connection = undefined; schema = undefined; if (pending) await (await pending).close(); }

let schema: Promise<void> | undefined;
export async function ensureMongoSchema() {
  if (!schema) schema = (async () => {
    const db = await getMongoDatabase();
    for (const name of ['properties', 'enquiries', 'listing_contacts', 'deleted_properties', 'metadata', 'site_settings', 'admin_credentials', 'migration_runs']) {
      try { await db.createCollection(name); } catch (error) { if ((error as { code?: number }).code !== 48) throw error; }
    }
    await db.collection('properties').createIndex({ reference: 1 }, { unique: true, partialFilterExpression: { reference: { $type: 'string' } } });
    await db.collection('properties').createIndex({'route.canonicalPath':1},{unique:true,partialFilterExpression:{'route.canonicalPath':{$type:'string'}}});
    await db.collection('properties').createIndex({ status: 1, purpose: 1, type: 1 });
    await db.collection('properties').createIndex({ status: 1, locality: 1, purpose: 1 });
    await db.collection('properties').createIndex({ 'details.values.pincode': 1, status: 1, purpose: 1 });
    await db.collection('enquiries').createIndex({ reference: 1 }, { unique: true, partialFilterExpression: { reference: { $type: 'string' } } });
    await db.collection('enquiries').createIndex({ propertyId: 1, createdAt: -1 });
    await db.collection('enquiries').createIndex({ enquiryType: 1, status: 1 });
    await db.collection('property_media.files').createIndex({ filename: 1 }, { unique: true });
    await db.collection<{ _id: string; version: number }>('metadata').updateOne({ _id: 'state' }, { $setOnInsert: { version: 0 } }, { upsert: true });
  })().catch(error => { schema = undefined; throw error; });
  return schema;
}

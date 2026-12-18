import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { getMongoDatabase, mongoDatabaseName, closeMongo } from '../lib/mongodb.ts';
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
try {
  const db = await getMongoDatabase(); await db.command({ ping: 1 });
  const counts = {};
  for (const name of ['properties', 'enquiries', 'listing_contacts', 'deleted_properties', 'site_settings', 'admin_credentials', 'property_media.files']) counts[name] = await db.collection(name).countDocuments();
  console.log(JSON.stringify({ connected: true, database: mongoDatabaseName(), counts }, null, 2));
} catch (error) { console.error('MongoDB connection failed. Check MONGODB_URI, the Atlas database user and Network Access. Error type: ' + String(error?.codeName || error?.name || 'connection').replace(/[^A-Za-z0-9_-]/g, '')); process.exitCode = 1; }
finally { await closeMongo().catch(() => {}); }

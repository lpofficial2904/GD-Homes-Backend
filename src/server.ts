import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { inspectBackend } from '../lib/backend-status.ts';
import { storageMode } from '../lib/storage-config.ts';
import { getMongoDatabase, ensureMongoSchema, closeMongo } from '../lib/mongodb.ts';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
const port = Number(process.env.PORT || 4000);
function existingServer() {
  console.log(`GD Homes backend is already running at http://127.0.0.1:${port}.\nUse the existing server. No duplicate backend was started.`);
}

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('Set a valid PORT in backend/.env (1–65535).');
  process.exitCode = 1;
} else {
  const state = await inspectBackend(port);
  if (state === 'running') existingServer();
  else if (state === 'occupied') {
    console.error(`Port ${port} belongs to another service. Choose a free backend PORT and update frontend BACKEND_URL to match.`);
    process.exitCode = 1;
  } else {
    let ready = true;
    try { if (storageMode() === 'mongodb') { await ensureMongoSchema(); await (await getMongoDatabase()).command({ ping: 1 }); } }
    catch { console.error('Storage connection failed. Check DATA_STORAGE, MONGODB_URI, Atlas database access and Network Access. No local fallback was used.'); process.exitCode = 1; ready = false; await closeMongo().catch(() => {}); }
    if (ready) {
    const server = createApp().listen(port, '127.0.0.1');
    server.requestTimeout=120000;
    server.headersTimeout=15000;
    server.keepAliveTimeout=5000;
    server.once('listening', () => console.log(`GD Homes backend: http://127.0.0.1:${port}\nHealth: http://127.0.0.1:${port}/api/health`));
    server.on('error', async (error: NodeJS.ErrnoException) => {
      // Two watch processes can pass the initial check at the same time.
      if (error.code === 'EADDRINUSE' && await inspectBackend(port) === 'running') { existingServer(); return; }
      console.error(error.code === 'EADDRINUSE' ? `Port ${port} belongs to another service. Choose a free backend PORT and update frontend BACKEND_URL to match.` : 'The backend could not start.');
      process.exitCode = 1;
    });
    for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => {
      server.closeAllConnections();
      server.close(() => { void closeMongo().finally(() => process.exit(0)); });
    });
    }
  }
}

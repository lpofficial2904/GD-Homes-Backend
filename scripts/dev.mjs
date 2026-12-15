import dotenv from 'dotenv';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { inspectBackend } from '../lib/backend-status.ts';

const directory = fileURLToPath(new URL('../', import.meta.url));
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
const port = Number(process.env.PORT || 4000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('Set a valid PORT in backend/.env (1–65535).');
  process.exitCode = 1;
} else {
  const state = await inspectBackend(port);
  if (state === 'running') {
    console.log(`GD Homes backend is already running.\n\nAPI:    http://127.0.0.1:${port}/api/properties\nHealth: http://127.0.0.1:${port}/api/health\n\nUse the existing server. No second backend was started.`);
  } else if (state === 'occupied') {
    console.error(`Port ${port} is occupied by another service. GD Homes backend was not started. Choose a free PORT in backend/.env and update frontend BACKEND_URL to match.`);
    process.exitCode = 1;
  } else {
    const child = spawn(process.execPath, ['--watch', 'src/server.ts'], { cwd: directory, stdio: 'inherit', windowsHide: true });
    child.on('error', () => { console.error('Unable to launch the backend.'); process.exitCode = 1; });
    child.on('exit', code => { process.exitCode = code || 0; });
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill());
  }
}

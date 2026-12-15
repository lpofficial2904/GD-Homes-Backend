import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { inspectBackend } from '../lib/backend-status.ts';

async function temporaryServer(handler) {
  const server = createServer(handler);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { server, port: server.address().port, close: () => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }) };
}
test('an existing healthy GD Homes backend is reused', async () => {
  const service = await temporaryServer((_request, response) => { response.setHeader('Content-Type', 'application/json'); response.end(JSON.stringify({ status: 'ok', service: 'gd-homes-backend' })); });
  try { assert.equal(await inspectBackend(service.port), 'running'); }
  finally { await service.close(); }
});
test('a different service on the chosen port is not mistaken for GD Homes', async () => {
  const service = await temporaryServer((_request, response) => { response.statusCode = 404; response.end('Another app'); });
  try { assert.equal(await inspectBackend(service.port), 'occupied'); }
  finally { await service.close(); }
});
test('a free port permits a fresh backend start', async () => {
  const service = await temporaryServer((_request, response) => response.end());
  await service.close();
  assert.equal(await inspectBackend(service.port), 'available');
});

import { createConnection } from 'node:net';

export async function inspectBackend(port: number): Promise<'running' | 'occupied' | 'available'> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(1500) });
    if (response.ok) {
      const data = await response.json();
      if (data.status === 'ok' && data.service === 'gd-homes-backend') return 'running';
    }
  } catch { /* A TCP check also detects services that do not speak HTTP. */ }
  const occupied = await new Promise<boolean>(resolve => {
    const socket = createConnection({ host: '127.0.0.1', port });
    const finish = (value: boolean) => { socket.destroy(); resolve(value); };
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    socket.setTimeout(750, () => finish(true));
  });
  return occupied ? 'occupied' : 'available';
}

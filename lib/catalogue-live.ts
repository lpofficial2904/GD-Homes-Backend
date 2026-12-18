import { createHash } from 'node:crypto';
import type { Property } from './properties.ts';
import { isJaipurCity } from './service-area.ts';

export function publicCatalogueRevision(properties: Property[]) {
  const publicProperties = properties.filter(property => isJaipurCity(property.city) && (!property.status || property.status === 'published'));
  return createHash('sha256').update(JSON.stringify(publicProperties)).digest('hex');
}

// One watcher per backend process, shared by every connected visitor. Reading the
// store also detects updates written by another backend worker on the same disk.
export function createCatalogueHub(readProperties: () => Promise<Property[]>, intervalMs = 1500) {
  const listeners = new Set<(revision: string) => void>();
  let revision = '';
  let pending: Promise<string> | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  function check(): Promise<string> {
    if (pending) return pending;
    pending = readProperties().then(properties => {
      const next = publicCatalogueRevision(properties);
      if (next !== revision) { revision = next; listeners.forEach(listener => listener(next)); }
      return next;
    }).finally(() => { pending = null; });
    return pending;
  }
  return {
    check,
    subscribe(listener: (revision: string) => void) {
      listeners.add(listener);
      if (revision) listener(revision);
      if (!timer) { timer = setInterval(() => { void check().catch(() => {}); }, intervalMs); timer.unref?.(); }
      void check().catch(() => {});
      return () => { listeners.delete(listener); if (!listeners.size && timer) { clearInterval(timer); timer = undefined; } };
    },
  };
}

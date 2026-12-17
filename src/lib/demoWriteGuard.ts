import { supabase } from '@/integrations/supabase/client';
import { isDemoMode } from '@/lib/demoTeam';

type AnyClient = { from: (table: string) => unknown };

const WRITE_METHODS = new Set(['insert', 'update', 'upsert', 'delete']);

/** Chainable, awaitable stand-in for a write query: resolves to an empty success. */
function noopWrite(): unknown {
  const result = { data: null, error: null, count: null, status: 204, statusText: 'No Content (demo mode)' };
  const proxy: unknown = new Proxy(function noop() { /* callable */ }, {
    get(_t, prop) {
      if (prop === 'then') {
        return (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
          Promise.resolve(result).then(resolve, reject);
      }
      if (prop === 'catch') return (f: (e: unknown) => unknown) => Promise.resolve(result).catch(f);
      if (prop === 'finally') return (f: () => void) => Promise.resolve(result).finally(f);
      return () => proxy;
    },
    apply() { return proxy; },
  });
  return proxy;
}

/**
 * Demo mode never writes to Supabase. Installed once at startup; the check runs
 * on every call so signing out of demo mode (no reload) restores real writes.
 */
export function installDemoWriteGuard(client: AnyClient = supabase as unknown as AnyClient): boolean {
  const tagged = client as AnyClient & { __demoGuard?: boolean };
  if (tagged.__demoGuard) return false;
  const originalFrom = client.from.bind(client);
  client.from = (table: string) => {
    const builder = originalFrom(table) as object;
    if (!isDemoMode()) return builder;
    return new Proxy(builder, {
      get(target, prop, receiver) {
        if (typeof prop === 'string' && WRITE_METHODS.has(prop)) return () => noopWrite();
        const value = Reflect.get(target, prop, receiver);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
  };
  tagged.__demoGuard = true;
  return true;
}

import { storageKey } from '../../core/storage';

/**
 * What a tool keeps in this browser for the next visit (never sent to the server; the privacy page names every key).
 * It is the last choice made here, also one made on a shared link. The address wins; as it leaves the defaults out, the
 * copied link of such a tool has to say at least one value.
 */
export function remembered(name: string) {
  const key = storageKey(name);
  return {
    read(): Record<string, string> {
      try {
        const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
        const entries = saved && typeof saved === 'object' ? Object.entries(saved) : [];
        return Object.fromEntries(entries.filter(([, value]) => typeof value === 'string'));
      } catch {
        return {}; // on the server, blocked or broken storage
      }
    },
    save(values: Record<string, string>): void {
      try {
        if (Object.keys(values).length) localStorage.setItem(key, JSON.stringify(values));
        else localStorage.removeItem(key);
      } catch {
        // the choice still works for this visit
      }
    },
  };
}

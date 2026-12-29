import type { OpsRequest } from "@/lib/ops";

/** A change the server turned down. Kept until its author uses it again or drops it. */
export interface Rejected extends OpsRequest {
  code: string;
}

/** localStorage, because it must be saved before the change is rolled back on screen. */
export const createRejectedList = (storageKey: string) => {
  const listeners = new Set<() => void>();
  let text = localStorage.getItem(storageKey) ?? "[]";
  let list: Rejected[] = JSON.parse(text);

  const refresh = () => {
    const now = localStorage.getItem(storageKey) ?? "[]";
    if (now === text) return;
    text = now;
    list = JSON.parse(now);
    for (const listener of listeners) listener();
  };
  const write = (next: Rejected[]) => {
    if (next.length > 0) localStorage.setItem(storageKey, JSON.stringify(next));
    else localStorage.removeItem(storageKey);
    refresh();
  };
  // Another tab may own the queue.
  addEventListener("storage", refresh);

  return {
    add: (entry: Rejected) => write([...list.filter(({ key }) => key !== entry.key), entry]),
    close: () => removeEventListener("storage", refresh),
    get: () => list,
    remove: (key: string) => write(list.filter((entry) => entry.key !== key)),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

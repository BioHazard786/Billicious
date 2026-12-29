import type { LeaderElection } from "@tanstack/offline-transactions";

/**
 * Lets one tab own the outbox, and hands it to a waiting tab when that one closes. The library's own
 * lock asks once and gives up, which leaves the remaining tab unable to save offline.
 */
export const createTabLock = (name: string): LeaderElection => {
  const listeners = new Set<(isLeader: boolean) => void>();
  const stopWaiting = new AbortController();
  let isLeader = false;
  let release = () => {};

  const hold = () => {
    isLeader = true;
    for (const listener of listeners) listener(true);
    return new Promise<void>((resolve) => (release = resolve));
  };

  return {
    isLeader: () => isLeader,
    onLeadershipChange: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    releaseLeadership: () => {
      isLeader = false;
      stopWaiting.abort();
      release();
    },
    requestLeadership: () =>
      new Promise<boolean>((resolve) => {
        void navigator.locks.request(name, { ifAvailable: true }, (lock) => {
          resolve(lock !== null);
          if (lock) return hold();
          navigator.locks
            .request(name, { signal: stopWaiting.signal }, hold)
            // Only rejects when this tab stops waiting.
            .catch(() => {});
        });
      }),
  };
};

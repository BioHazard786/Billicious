import {
  BrowserCollectionCoordinator,
  createBrowserWASQLitePersistence,
  openBrowserWASQLiteOPFSDatabase,
  persistedCollectionOptions,
} from "@tanstack/browser-db-sqlite-persistence";
import {
  IndexedDBAdapter,
  NonRetriableError,
  startOfflineExecutor,
} from "@tanstack/offline-transactions";
import { createCollection, type SyncConfig } from "@tanstack/react-db";

import type { SyncResponse } from "@/api/sync";
import type { ExpenseRow, GroupRow, RecurringRow } from "@/db/schema";
import { ApiFailure, SecondTabOffline, api } from "@/lib/api";
import type { Op, OpsRequest } from "@/lib/ops";
import { sendWaiting } from "@/lib/photos";

import { createRejectedList } from "@/lib/store/rejected";
import { createTabLock } from "@/lib/store/tab-lock";

export type Group = GroupRow;
export type Member = SyncResponse["members"][number];
export type Expense = ExpenseRow;
export type Recurring = RecurringRow;
/** A group someone asked this person to join. Its id is the place kept for them. */
export type Invite = SyncResponse["invites"][number];
export type Me = NonNullable<SyncResponse["me"]>;

export interface CachedUser {
  email: string;
  id: string;
  image?: string | null;
  name: string;
}

/** Raise this whenever the saved rows change shape. Devices then load everything again. */
const SCHEMA_VERSION = 4;

const databaseName = (userId: string) => `billicious-${userId}.sqlite`;

const openPersistence = async (userId: string) => {
  try {
    const database = await openBrowserWASQLiteOPFSDatabase({
      databaseName: databaseName(userId),
      timeoutMs: 8000,
    });
    const coordinator = new BrowserCollectionCoordinator({ dbName: databaseName(userId) });
    return {
      close: async () => {
        coordinator.dispose();
        await database.close?.();
      },
      persistence: createBrowserWASQLitePersistence({ coordinator, database }),
    };
  } catch (error) {
    // Some private windows refuse to store files. The app then keeps everything in memory.
    console.warn("Saving on this device is unavailable", error);
    return null;
  }
};

type Saved = Awaited<ReturnType<typeof openPersistence>>;

/** A collection whose rows arrive through `pull` below instead of a connection of its own. */
const createSynced = <T extends { id: string }>(id: string, saved: Saved) => {
  type Controls = Parameters<SyncConfig<T, string>["sync"]>[0];
  let controls: Controls | undefined;
  const options = {
    getKey: (row: T) => row.id,
    id,
    startSync: true,
    sync: {
      rowUpdateMode: "full" as const,
      sync: (given: Controls) => {
        controls = given;
        given.markReady();
      },
    },
  };
  const collection = saved
    ? createCollection(
        persistedCollectionOptions<T, string>({
          ...options,
          persistence: saved.persistence,
          schemaVersion: SCHEMA_VERSION,
        }),
      )
    : createCollection<T, string>(options);
  const synced = () => {
    if (!controls) throw new Error(`${id} has not started`);
    return controls;
  };

  return {
    collection,
    readNote: (key: string) => synced().metadata?.collection.get(key),
    /** Writes rows from the server, with a note saved in the same transaction. */
    write: (change: { note?: [string, unknown]; put: T[]; remove: string[] }) => {
      const { begin, commit, metadata, write } = synced();
      const known = collection._state.syncedData;
      begin();
      for (const row of change.put) {
        write({ type: known.has(row.id) ? "update" : "insert", value: row });
      }
      for (const key of change.remove) if (known.has(key)) write({ key, type: "delete" });
      if (change.note) metadata?.collection.set(...change.note);
      commit();
    },
    syncedKeys: () => [...collection._state.syncedData.keys()],
    syncedRow: (key: string) => collection._state.syncedData.get(key),
  };
};

type Synced<T extends { id: string }> = ReturnType<typeof createSynced<T>>;

/** Makes a collection match a full list from the server, touching only what differs. */
const replaceAll = <T extends { id: string }>(target: Synced<T>, rows: T[]) => {
  const keep = new Set(rows.map((row) => row.id));
  const put = rows.filter(
    (row) => JSON.stringify(target.syncedRow(row.id)) !== JSON.stringify(row),
  );
  const remove = target.syncedKeys().filter((key) => !keep.has(key));
  if (put.length > 0 || remove.length > 0) target.write({ put, remove });
};

export interface StoreStatus {
  /** Saving on this device failed while running. Only opening the app again recovers. */
  broken: boolean;
  /** False until this device has everything at least once. */
  loaded: boolean;
  online: boolean;
  /** Changes waiting to be sent. */
  pending: number;
  /** The server no longer knows this session. */
  signedOut: boolean;
}

export const openStore = async (user: CachedUser) => {
  const saved = await openPersistence(user.id);
  const groups = createSynced<Group>("groups", saved);
  const members = createSynced<Member>("members", saved);
  const expenses = createSynced<Expense>("expenses", saved);
  const recurring = createSynced<Recurring>("recurring", saved);
  const invites = createSynced<Invite>("invites", saved);
  /** One row: this person, as the server knows them now. */
  const me = createSynced<Me>("me", saved);
  const all = [groups, members, expenses, recurring, invites, me];
  await Promise.all(all.map(({ collection }) => collection.preload()));

  const rejected = createRejectedList(`billicious-rejected-${user.id}`);
  const listeners = new Set<() => void>();
  let status: StoreStatus = {
    broken: false,
    loaded: expenses.readNote("cursors") !== undefined,
    online: navigator.onLine,
    pending: 0,
    signedOut: false,
  };
  const setStatus = (change: Partial<StoreStatus>) => {
    const next = { ...status, ...change };
    if (JSON.stringify(next) === JSON.stringify(status)) return;
    status = next;
    for (const listener of listeners) listener();
  };

  for (const { collection } of all) {
    if (collection.status === "crashed") setStatus({ broken: true });
    collection.on("status:crashed", () => setStatus({ broken: true }));
  }

  const pullOnce = async () => {
    for (let more = true; more;) {
      const cursors = expenses.readNote("cursors") ?? {};
      const page = await api<SyncResponse>("POST", "sync", { cursors });
      const visible = new Set(page.groups.map((group) => group.id));
      replaceAll(groups, page.groups);
      replaceAll(members, page.members);
      replaceAll(recurring, page.recurring);
      replaceAll(invites, page.invites);
      replaceAll(me, page.me ? [page.me] : []);
      expenses.write({
        note: ["cursors", page.cursors],
        put: page.expenses.filter((row) => row.deletedAt === null),
        remove: [
          ...page.expenses.filter((row) => row.deletedAt !== null).map((row) => row.id),
          ...expenses
            .syncedKeys()
            .filter((key) => !visible.has(expenses.syncedRow(key)?.groupId ?? "")),
        ],
      });
      more = page.more;
    }
    setStatus({ loaded: true, signedOut: false });
    void sendWaiting();
  };

  const noteFailure = (error: unknown) => {
    if (error instanceof ApiFailure && error.status === 401) setStatus({ signedOut: true });
    throw error;
  };

  let running: Promise<void> | undefined;
  let queued: Promise<void> | undefined;
  /** Gets what is new. A call during a pull waits for one that starts after it. */
  const pull = (): Promise<void> => {
    if (queued) return queued;
    const start = () => {
      queued = undefined;
      running = pullOnce()
        .catch(noteFailure)
        .finally(() => (running = undefined));
      return running;
    };
    if (!running) return start();
    queued = running.catch(() => {}).then(start);
    return queued;
  };

  const send = async (request: OpsRequest) => {
    await api("POST", "ops", request).catch(noteFailure);
    await pull();
  };

  const countPending = (extra = 0) =>
    setStatus({ pending: Math.max(0, outbox.getPendingCount() + extra) });

  const canQueue = (await IndexedDBAdapter.probe()).available;
  const outbox = startOfflineExecutor({
    collections: {
      expenses: expenses.collection,
      groups: groups.collection,
      members: members.collection,
      recurring: recurring.collection,
    },
    leaderElection: createTabLock(`billicious-outbox-${user.id}`),
    mutationFns: {
      ops: async ({ transaction }) => {
        const request = transaction.metadata as unknown as OpsRequest;
        countPending();
        try {
          await send(request);
          // The outbox drops this one only after we return.
          countPending(-1);
        } catch (error) {
          if (!(error instanceof ApiFailure && error.isFinal)) throw error;
          // Saved before the change disappears from the screen, so it is never just lost.
          if (outbox.isOfflineEnabled) rejected.add({ ...request, code: error.code });
          countPending(-1);
          throw new NonRetriableError(error.code);
        }
      },
    },
    // Everything else, such as an expired session or a busy server, can work later.
    shouldRetry: (error) => !(error instanceof NonRetriableError),
    storage: canQueue ? new IndexedDBAdapter(`billicious-outbox-${user.id}`) : undefined,
  });
  await outbox.waitForInit();
  countPending();

  /**
   * Shows a change at once and sends it when it can. `mutate` gets the change's key, which goes in
   * `lastOpId` so that a later change can be based on this one before the server has seen it.
   */
  const change = async (groupId: string, ops: Op[], mutate: (key: string) => void) => {
    const isKept = outbox.isOfflineEnabled;
    if (!isKept && !navigator.onLine) throw new SecondTabOffline();
    const key = crypto.randomUUID();
    const transaction = outbox.createOfflineTransaction({
      autoCommit: false,
      metadata: { groupId, key, ops },
      mutationFnName: "ops",
    });
    transaction.mutate(() => mutate(key));
    const done = Promise.resolve(transaction.commit());
    // Without the queue, only the server's answer means it is saved.
    if (!isKept) {
      await done;
      return;
    }
    setStatus({ pending: status.pending + 1 });
    done.catch((error: unknown) => console.warn("Change not saved", error));
  };

  /** For what only the server can decide, such as deleting a group. Needs a connection. */
  const changeNow = (groupId: string, ops: Op[]) =>
    send({ groupId, key: crypto.randomUUID(), ops });

  const refresh = () => {
    setStatus({ online: navigator.onLine });
    if (navigator.onLine && document.visibilityState === "visible") pull().catch(console.warn);
  };
  const stopLive = listen(refresh);
  addEventListener("online", refresh);
  addEventListener("offline", refresh);
  document.addEventListener("visibilitychange", refresh);
  refresh();

  const close = async () => {
    removeEventListener("online", refresh);
    removeEventListener("offline", refresh);
    document.removeEventListener("visibilitychange", refresh);
    stopLive();
    outbox.dispose();
    rejected.close();
    await saved?.close();
  };

  return {
    change,
    changeNow,
    /** Removes everything this person saved on this device. */
    erase: async () => {
      await outbox.clearOutbox();
      await close();
      for (const { key } of rejected.get()) rejected.remove(key);
      // Its entries are already gone. Safari can keep the empty database, because the library never closes it.
      indexedDB.deleteDatabase(`billicious-outbox-${user.id}`);
      const files = await navigator.storage?.getDirectory?.().catch(() => null);
      for await (const name of files?.keys() ?? []) {
        if (name.startsWith(databaseName(user.id))) await files?.removeEntry(name);
      }
    },
    expenses: expenses.collection,
    getStatus: () => status,
    groups: groups.collection,
    invites: invites.collection,
    me: me.collection,
    members: members.collection,
    pull,
    recurring: recurring.collection,
    rejected,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    user,
  };
};

export type Store = Awaited<ReturnType<typeof openStore>>;

/**
 * Hears from the server when someone changes a shared group. Returns a function that stops it.
 * Connected only while the app is on screen: otherwise the server sends a notification instead.
 */
const listen = (onChange: () => void) => {
  let socket: WebSocket | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let wait = 1000;
  let stopped = false;

  const connect = () => {
    clearTimeout(retry);
    if (stopped || !navigator.onLine || document.visibilityState === "hidden") return;
    if (socket && socket.readyState <= WebSocket.OPEN) return;
    socket = new WebSocket(`${location.origin.replace("http", "ws")}/api/v1/live`);
    socket.onopen = () => {
      wait = 1000;
      // Something may have changed just before it opened.
      onChange();
    };
    socket.onmessage = ({ data }) => {
      if (data === "sync") onChange();
    };
    socket.onclose = () => {
      if (stopped) return;
      retry = setTimeout(connect, wait * (1 + Math.random()));
      wait = Math.min(wait * 2, 5 * 60_000);
    };
  };
  // Phones and proxies drop quiet connections.
  const beat = setInterval(() => {
    if (socket?.readyState === WebSocket.OPEN) socket.send("ping");
  }, 45_000);
  const wake = () => {
    if (document.visibilityState === "visible") connect();
    else socket?.close();
  };
  addEventListener("online", wake);
  document.addEventListener("visibilitychange", wake);
  connect();

  return () => {
    stopped = true;
    clearTimeout(retry);
    clearInterval(beat);
    removeEventListener("online", wake);
    document.removeEventListener("visibilitychange", wake);
    socket?.close();
  };
};

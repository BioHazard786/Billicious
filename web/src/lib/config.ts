import { useSyncExternalStore } from "react";

import type { Config } from "@/routes/api/v1/config";

import { api } from "@/lib/api";

const KEY = "billicious-config";
const NOTHING: Config = { google: false, photos: false, push: null };

const saved = (): Config => {
  try {
    return { ...NOTHING, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return NOTHING;
  }
};

let current: Config | undefined;
let asked = false;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  if (!asked) {
    asked = true;
    api<Config>("GET", "config").then(
      (config) => {
        current = config;
        localStorage.setItem(KEY, JSON.stringify(config));
        for (const tell of listeners) tell();
      },
      () => {
        // Offline: what was true last time will do, and the next screen asks again.
        asked = false;
      },
    );
  }
  return () => listeners.delete(listener);
};

/** What this deployment has switched on. Remembered, so it is right offline too. */
export const useConfig = () =>
  useSyncExternalStore(
    subscribe,
    () => (current ??= saved()),
    () => NOTHING,
  );

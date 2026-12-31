import { useSyncExternalStore } from "react";

import { authClient } from "@/lib/auth-client";

const METHODS = ["email", "google", "passkey"] as const;
export type SignInMethod = (typeof METHODS)[number];

/** Anyone can write this cookie in their own browser, so only what the page knows counts. */
export const parseMethod = (cookie: string | null): SignInMethod | null =>
  METHODS.find((method) => method === cookie) ?? null;

const never = () => () => {};

/** How someone signed in on this device last time. Null on the server, which draws the page first. */
export const useLastMethod = () =>
  useSyncExternalStore(
    never,
    () => parseMethod(authClient.getLastUsedLoginMethod()),
    () => null,
  );

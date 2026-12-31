import type { Config } from "@/routes/api/v1/config";

import { api } from "@/lib/api";

/** Whose notifications this browser gets, and at which address. */
const KEY = "billicious-push";
const note = (userId: string, { endpoint }: PushSubscription) => `${userId} ${endpoint}`;

const registration = async () => navigator.serviceWorker?.getRegistration();
const subscribed = async () => (await registration())?.pushManager?.getSubscription() ?? null;

/** On an iPhone or iPad only an app on the home screen may show notifications. */
const needsHomeScreen = () =>
  "standalone" in navigator && !navigator.standalone && navigator.maxTouchPoints > 0;

export type PushState = "denied" | "home_screen" | "off" | "on" | "unsupported";

export const readPushState = async (userId: string): Promise<PushState> => {
  if (needsHomeScreen()) return "home_screen";
  if (!("Notification" in window) || !(await registration())?.pushManager) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const subscription = await subscribed();
  return subscription && localStorage.getItem(KEY) === note(userId, subscription) ? "on" : "off";
};

/** Call it from a tap: browsers only ask for permission then. */
export const turnOnPush = async (userId: string, applicationServerKey: string) => {
  if ((await Notification.requestPermission()) !== "granted") return;
  const manager = (await registration())?.pushManager;
  if (!manager) return;
  // An older address may belong to someone else who used this browser, or to an older key.
  await (await manager.getSubscription())?.unsubscribe();
  const subscription = await manager.subscribe({ applicationServerKey, userVisibleOnly: true });
  await api("POST", "devices", subscription);
  localStorage.setItem(KEY, note(userId, subscription));
};

export const turnOffPush = async () => {
  localStorage.removeItem(KEY);
  const subscription = await subscribed();
  if (!subscription) return;
  await subscription.unsubscribe();
  // Should this fail, the server forgets the address the next time it tries it.
  await api("DELETE", "devices", { endpoint: subscription.endpoint }).catch(console.warn);
};

/**
 * A push address belongs to the session that added it. Call this when someone signs in, so that
 * `checkPush` adds it again under the new session.
 */
export const renewPush = () => {
  const saved = localStorage.getItem(KEY);
  if (saved) localStorage.setItem(KEY, `${saved.split(" ")[0]} `);
};

/** Browsers replace the address now and then, and someone else may have signed in here. */
export const checkPush = async (userId: string) => {
  const saved = localStorage.getItem(KEY);
  if (!saved || !navigator.onLine || (await readPushState(userId)) !== "off") return;
  if (!saved.startsWith(`${userId} `)) return turnOffPush();
  const { push } = await api<Config>("GET", "config");
  if (push && Notification.permission === "granted") await turnOnPush(userId, push);
};

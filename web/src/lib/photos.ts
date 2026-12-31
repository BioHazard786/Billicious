import { ApiFailure, sendPhoto } from "@/lib/api";

/** Photos of receipts that wait here until there is a connection. */
const CACHE = "billicious-photos";
const DAY = 24 * 60 * 60 * 1000;
const ADDED = "x-added";

export const receiptUrl = (groupId: string, photoId: string) =>
  `/api/v1/groups/${groupId}/photos/${photoId}`;

/** Before the expense names it, so that closing the app in between loses nothing. */
export const keepUntilSent = async (groupId: string, photoId: string, photo: Blob) => {
  const cache = await caches.open(CACHE);
  await cache.put(
    receiptUrl(groupId, photoId),
    new Response(photo, {
      headers: { "Content-Type": "image/jpeg", [ADDED]: String(Date.now()) },
    }),
  );
};

/** The photo itself while it is still only on this device. */
export const waitingPhoto = async (url: string) => {
  const found = await (await caches.open(CACHE)).match(url);
  return found ? found.blob() : null;
};

export const countWaiting = async () => (await (await caches.open(CACHE)).keys()).length;

export const forgetWaiting = () => caches.delete(CACHE);

let sending: Promise<void> | undefined;

const sendAll = async () => {
  const cache = await caches.open(CACHE);
  for (const request of await cache.keys()) {
    const found = await cache.match(request);
    if (!found) continue;
    try {
      await sendPhoto(new URL(request.url).pathname, await found.blob());
    } catch (error) {
      if (!(error instanceof ApiFailure)) throw error;
      const age = Date.now() - Number(found.headers.get(ADDED));
      // The server learns about the expense first, so an unknown photo can still become a known one.
      const isLost = error.code === "invalid" || (error.code === "not_found" && age > DAY);
      if (!isLost) continue;
      console.warn("Photo dropped", error.code);
    }
    await cache.delete(request);
  }
};

/** Sends what waits. Called after every sync, so most of the time there is nothing to do. */
export const sendWaiting = () =>
  (sending ??= sendAll()
    .catch(console.warn)
    .finally(() => (sending = undefined)));

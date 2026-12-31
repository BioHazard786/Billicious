/** Filled by `public/push.js` when another app shares something with this one. */
const CACHE = "shared";
/** Later than this, whoever shared it gave up, and would not expect it in a new expense. */
const FRESH = 10 * 60_000;

export const forgetShared = async () => {
  if ("caches" in window) await caches.delete(CACHE);
};

/** What was shared, once: a photo or a text. */
export const takeShared = async (): Promise<File | string | null> => {
  // Browsers leave it out on addresses without https.
  if (!("caches" in window)) return null;
  const kept = await caches.match("/shared", { cacheName: CACHE });
  if (!kept) return null;
  await forgetShared();
  if (Date.now() - Number(kept.headers.get("x-shared-at")) > FRESH) return null;
  const type = kept.headers.get("content-type") ?? "";
  if (!type.startsWith("image/")) return (await kept.text()).trim() || null;
  return new File([await kept.blob()], "shared", { type });
};

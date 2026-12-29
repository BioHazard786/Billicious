// Loaded by the service worker that `scripts/build-sw.mjs` writes. Shows what `src/api/hub.ts` sends.
self.addEventListener("push", (event) => {
  const { body, tag, title, url } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, {
      badge: "/icon-192.png",
      body,
      data: { url },
      icon: "/icon-192.png",
      // Sound again when a newer one takes the place of an older one.
      renotify: true,
      tag,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { url } = event.notification.data;
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ includeUncontrolled: true, type: "window" });
      if (!open) return self.clients.openWindow(url);
      // The open app goes there by itself, which is faster than loading it again.
      open.postMessage({ type: "open", url });
      return open.focus();
    })(),
  );
});

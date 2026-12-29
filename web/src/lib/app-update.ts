import { toast } from "@/components/ui/toast";

const offer = (worker: ServiceWorker) =>
  toast.add({
    actionProps: {
      children: "Reload",
      onClick: () => {
        // Another tab may have started it already, and then only this page is old.
        if (worker.state !== "installed") {
          location.reload();
          return;
        }
        navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), {
          once: true,
        });
        worker.postMessage({ type: "SKIP_WAITING" });
      },
    },
    description: "Reload to update Billicious.",
    // The same id, so a second update replaces this message.
    id: "app-update",
    timeout: 0,
    title: "New version ready",
    type: "info",
  });

/**
 * Makes the app open offline. A refresh shows the saved version, and a new one waits until every
 * tab is closed, so offer to switch as soon as one is ready.
 */
export const registerServiceWorker = async () => {
  const registration = await navigator.serviceWorker.register("/sw.js");
  // Without a controller this is the first visit, which already shows the newest version.
  const offerIfUpdate = (worker: ServiceWorker | null) => {
    if (worker?.state === "installed" && navigator.serviceWorker.controller) {
      offer(worker);
    }
  };
  const watchInstalling = () => {
    const worker = registration.installing;
    worker?.addEventListener("statechange", () => offerIfUpdate(worker));
  };
  offerIfUpdate(registration.waiting);
  // The browser may have started downloading before this ran, and then "updatefound" is already over.
  watchInstalling();
  registration.addEventListener("updatefound", watchInstalling);
  // Browsers look for updates only when a page loads, but an installed app can stay open for days.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && navigator.onLine) {
      registration.update().catch(console.error);
    }
  });
};

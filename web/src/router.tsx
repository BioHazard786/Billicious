import { createRouter as createTanStackRouter } from "@tanstack/react-router";

import { Spinner } from "@/components/ui/spinner";

import { routeTree } from "./routeTree.gen";

const Pending = () => (
  <main className="grid min-h-dvh place-items-center">
    <Spinner className="size-6" />
  </main>
);

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    scrollRestoration: true,
    // Every page starts from the same saved HTML, which holds this. A route with its own would not match it.
    defaultPendingComponent: Pending,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
  });

  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}

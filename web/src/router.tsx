import { createRouter as createTanStackRouter } from "@tanstack/react-router";

import { Loader } from "@/components/ui/loader";

import { routeTree } from "@/routeTree.gen";

const Pending = () => (
  <main className="grid min-h-dvh place-items-center">
    <Loader />
  </main>
);

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    // An overlay leaves the page under it where it is.
    scrollRestoration: ({ location: { pathname, search } }) =>
      !/^\/groups\/[^/]+\/(settle|expenses\/[^/]+)$/.test(pathname) &&
      !("open" in search || "expense" in search),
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

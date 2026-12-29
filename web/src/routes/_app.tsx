import { Outlet, createFileRoute } from "@tanstack/react-router";

import Crying from "@/components/cats/crying";
import { Button } from "@/components/ui/button";
import { enterApp } from "@/lib/session";
import { StoreContext } from "@/lib/store/hooks";

export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ location }) => ({ store: await enterApp(location.href) }),
  component: App,
  errorComponent: Broken,
  // The data lives in this browser, so there is nothing for a server to render.
  ssr: false,
});

function App() {
  const { store } = Route.useRouteContext();
  return (
    <StoreContext value={store}>
      <Outlet />
    </StoreContext>
  );
}

function Broken() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-5 px-6 text-center">
      <Crying className="h-44 text-forest dark:text-lime" />
      <h1 className="type-display text-5xl">That broke</h1>
      <p className="text-muted-foreground">Your expenses are safe. Reload to try again.</p>
      <Button onClick={() => location.reload()} size="lg">
        Reload
      </Button>
    </main>
  );
}

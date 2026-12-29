import { Outlet, createFileRoute } from "@tanstack/react-router";

import Crying from "@/components/cats/crying";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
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
    <main className="flex min-h-dvh">
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <Crying className="h-44 text-forest dark:text-lime" />
          </EmptyMedia>
          <EmptyTitle>
            <h1 className="type-display text-5xl">That broke</h1>
          </EmptyTitle>
          <EmptyDescription>Your expenses are safe. Reload to try again.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button onClick={() => location.reload()} size="lg">
            Reload
          </Button>
        </EmptyContent>
      </Empty>
    </main>
  );
}

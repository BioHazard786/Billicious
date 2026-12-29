import { Outlet, createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { StatusBanner } from "@/components/status-banner";

export const Route = createFileRoute("/_app/_tabs")({
  component: () => (
    <AppShell>
      <StatusBanner />
      <Outlet />
    </AppShell>
  ),
});

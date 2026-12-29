import { createFileRoute } from "@tanstack/react-router";

import { googleEnabled } from "@/lib/auth";

/** What this deployment has switched on. Self-hosters may leave Google out. */
export const Route = createFileRoute("/api/v1/config")({
  server: { handlers: { GET: () => Response.json({ google: googleEnabled }) } },
});

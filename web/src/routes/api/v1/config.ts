import { createFileRoute } from "@tanstack/react-router";

import { pushKey } from "@/api/hub";
import { googleEnabled } from "@/lib/auth";

/** What this deployment has switched on. Self-hosters may leave out Google and notifications. */
export interface Config {
  google: boolean;
  /** The key browsers need to subscribe, or null without notifications. */
  push: string | null;
}

export const Route = createFileRoute("/api/v1/config")({
  server: {
    handlers: {
      GET: () => Response.json({ google: googleEnabled, push: pushKey } satisfies Config),
    },
  },
});

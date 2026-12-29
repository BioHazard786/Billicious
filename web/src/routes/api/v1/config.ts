import { createFileRoute } from "@tanstack/react-router";

import { pushKey } from "@/api/hub";
import { hasPhotos } from "@/api/photos";
import { googleEnabled } from "@/lib/auth";

/** What this deployment has switched on. Self-hosters may leave out all of it. */
export interface Config {
  google: boolean;
  /** Whether there is somewhere to keep photos. */
  photos: boolean;
  /** The key browsers need to subscribe, or null without notifications. */
  push: string | null;
}

export const Route = createFileRoute("/api/v1/config")({
  server: {
    handlers: {
      GET: () =>
        Response.json({ google: googleEnabled, photos: hasPhotos, push: pushKey } satisfies Config),
    },
  },
});

import { createFileRoute } from "@tanstack/react-router";

import { disconnectApp } from "@/api/access";
import { signedIn } from "@/api/http";

export const Route = createFileRoute("/api/v1/access/apps/$clientId")({
  server: {
    handlers: {
      DELETE: signedIn<{ clientId: string }>(async ({ params, user }) => {
        await disconnectApp(user.id, params.clientId);
        return { ok: true };
      }),
    },
  },
});

import { createFileRoute } from "@tanstack/react-router";

import { signOutDevice } from "@/api/access";
import { signedIn } from "@/api/http";

export const Route = createFileRoute("/api/v1/access/sessions/$sessionId")({
  server: {
    handlers: {
      DELETE: signedIn<{ sessionId: string }>(async ({ params, user }) => {
        await signOutDevice(user.id, params.sessionId);
        return { ok: true };
      }),
    },
  },
});

import { createFileRoute } from "@tanstack/react-router";

import { readBody, signedIn } from "@/api/http";
import { pull } from "@/api/sync";
import { syncRequest } from "@/lib/ops";

export const Route = createFileRoute("/api/v1/sync")({
  server: {
    handlers: {
      POST: signedIn(async ({ request, user }) =>
        pull(user.id, (await readBody(request, syncRequest)).cursors),
      ),
    },
  },
});

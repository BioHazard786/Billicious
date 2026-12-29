import { createFileRoute } from "@tanstack/react-router";

import { readBody, signedIn } from "@/api/http";
import { applyOps } from "@/api/ops";
import { opsRequest } from "@/lib/ops";

export const Route = createFileRoute("/api/v1/ops")({
  server: {
    handlers: {
      POST: signedIn(async ({ request, user }) =>
        applyOps(await readBody(request, opsRequest), user),
      ),
    },
  },
});

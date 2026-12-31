import { createFileRoute } from "@tanstack/react-router";

import { readAccess } from "@/api/access";
import { signedIn } from "@/api/http";

/** What can reach this person's account. */
export const Route = createFileRoute("/api/v1/access/")({
  server: {
    handlers: { GET: signedIn(({ sessionId, user }) => readAccess(user.id, sessionId)) },
  },
});

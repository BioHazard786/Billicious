import { createFileRoute } from "@tanstack/react-router";

import { deletedIn } from "@/api/history";
import { signedIn } from "@/api/http";

export const Route = createFileRoute("/api/v1/groups/$groupId/deleted")({
  server: {
    handlers: {
      GET: signedIn<{ groupId: string }>(({ params, user }) => deletedIn(params.groupId, user.id)),
    },
  },
});

import { createFileRoute } from "@tanstack/react-router";

import { readBody, signedIn } from "@/api/http";
import { join, joinRequest, readInvite } from "@/api/invites";

export const Route = createFileRoute("/api/v1/invites/$token")({
  server: {
    handlers: {
      GET: signedIn<{ token: string }>(({ params, user }) => readInvite(params.token, user.id)),
      POST: signedIn<{ token: string }>(async ({ params, request, user }) =>
        join(params.token, (await readBody(request, joinRequest)).memberId, user),
      ),
    },
  },
});

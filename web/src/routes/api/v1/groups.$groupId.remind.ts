import { createFileRoute } from "@tanstack/react-router";

import { readBody, signedIn } from "@/api/http";
import { remind, remindRequest } from "@/api/remind";

export const Route = createFileRoute("/api/v1/groups/$groupId/remind")({
  server: {
    handlers: {
      POST: signedIn<{ groupId: string }>(async ({ params, request, user }) =>
        remind(params.groupId, (await readBody(request, remindRequest)).memberId, user),
      ),
    },
  },
});

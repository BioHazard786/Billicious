import { createFileRoute } from "@tanstack/react-router";

import { readBody, signedIn } from "@/api/http";
import { answer, answerRequest } from "@/api/invites";

export const Route = createFileRoute("/api/v1/invitations/$memberId")({
  server: {
    handlers: {
      POST: signedIn<{ memberId: string }>(async ({ params, request, user }) =>
        answer(params.memberId, (await readBody(request, answerRequest)).accept, user),
      ),
    },
  },
});

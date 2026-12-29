import { createFileRoute } from "@tanstack/react-router";

import { signedIn } from "@/api/http";
import { saveReceipt, serveReceipt } from "@/api/photos";

/** The photo of a receipt. First name it with the operation `expense.photo`, then send it here. */
export const Route = createFileRoute("/api/v1/groups/$groupId/photos/$photoId")({
  server: {
    handlers: {
      GET: signedIn<{ groupId: string; photoId: string }>(({ params, user }) =>
        serveReceipt(params, user.id),
      ),
      PUT: signedIn<{ groupId: string; photoId: string }>(({ params, request, user }) =>
        saveReceipt(params, user.id, request),
      ),
    },
  },
});

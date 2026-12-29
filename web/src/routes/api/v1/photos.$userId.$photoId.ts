import { createFileRoute } from "@tanstack/react-router";

import { signedIn } from "@/api/http";
import { serveFace } from "@/api/photos";

/** Someone's picture. Its address comes from sync, or from looking them up by username. */
export const Route = createFileRoute("/api/v1/photos/$userId/$photoId")({
  server: {
    handlers: {
      GET: signedIn<{ photoId: string; userId: string }>(({ params }) =>
        serveFace(params.userId, params.photoId),
      ),
    },
  },
});

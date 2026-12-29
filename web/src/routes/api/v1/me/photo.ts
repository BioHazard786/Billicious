import { createFileRoute } from "@tanstack/react-router";

import { signedIn } from "@/api/http";
import { changeFace } from "@/api/photos";

/** Your own picture: a JPEG of at most 1 MB as the whole body. */
export const Route = createFileRoute("/api/v1/me/photo")({
  server: {
    handlers: {
      DELETE: signedIn(({ user }) => changeFace(user.id)),
      PUT: signedIn(({ request, user }) => changeFace(user.id, request)),
    },
  },
});

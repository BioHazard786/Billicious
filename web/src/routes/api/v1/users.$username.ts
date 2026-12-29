import { createFileRoute } from "@tanstack/react-router";

import { signedIn } from "@/api/http";
import { findPerson } from "@/api/people";

export const Route = createFileRoute("/api/v1/users/$username")({
  server: {
    handlers: {
      GET: signedIn<{ username: string }>(({ params }) => findPerson(params.username)),
    },
  },
});

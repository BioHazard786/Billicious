import { createFileRoute } from "@tanstack/react-router";

import { readWithCloud } from "@/api/ai";
import { readBody, signedIn } from "@/api/http";
import { readRequest } from "@/lib/ai/reading";

/** Text from a receipt or a sentence in, one reading out. */
export const Route = createFileRoute("/api/v1/ai/parse")({
  server: {
    handlers: {
      POST: signedIn(async ({ request, user }) =>
        readWithCloud(user.id, await readBody(request, readRequest)),
      ),
    },
  },
});

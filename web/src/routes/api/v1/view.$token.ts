import { createFileRoute } from "@tanstack/react-router";

import { anyone } from "@/api/http";
import { readView } from "@/api/view";

/** The only data that opens without an account. */
export const Route = createFileRoute("/api/v1/view/$token")({
  server: {
    handlers: { GET: anyone<{ token: string }>(({ params }) => readView(params.token)) },
  },
});

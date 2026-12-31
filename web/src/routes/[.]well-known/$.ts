import { createFileRoute } from "@tanstack/react-router";

import { auth } from "@/lib/auth";

/** Where agents look up how to sign in. */
export const Route = createFileRoute("/.well-known/$")({
  server: { handlers: { GET: ({ request }) => auth.handler(request) } },
});

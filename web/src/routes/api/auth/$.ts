import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";

import { auth } from "@/lib/auth";
import { mcpUrl } from "@/lib/auth-factory";

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const url = new URL(request.url);
        // Some agents don't say what they want access to. There is only one thing to give.
        if (url.pathname.endsWith("/oauth2/authorize") && !url.searchParams.has("resource")) {
          url.searchParams.set("resource", mcpUrl(env.BETTER_AUTH_URL));
          return auth.handler(new Request(url, request));
        }
        return auth.handler(request);
      },
      POST: ({ request }) => auth.handler(request),
    },
  },
});

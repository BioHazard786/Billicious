import { createFileRoute } from "@tanstack/react-router";

/** For AI assistants. Loaded when one calls, so that nobody else waits for it. */
export const Route = createFileRoute("/api/mcp")({
  server: {
    handlers: {
      ANY: async ({ request }) => (await import("@/api/mcp/server")).handleMcp(request),
    },
  },
});

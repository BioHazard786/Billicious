import handler from "@tanstack/react-start/server-entry";
import { exports } from "cloudflare:workers";

import { forgetOldUsage } from "@/api/ai";
import { forgetUnusedApps } from "@/api/apps";
import { addDueExpenses } from "@/api/recurring";
import { auth } from "@/lib/auth";

export { UserHub } from "@/api/hub";

/** Opens the "something changed" socket. Here rather than in a route, which could not return one. */
const live = async (request: Request) => {
  if (request.headers.get("Upgrade") !== "websocket") return new Response(null, { status: 426 });
  // Browsers send cookies with sockets opened by any site, so refuse the other sites.
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return new Response(null, { status: 403 });
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new Response(null, { status: 401 });
  return exports.UserHub.getByName(session.user.id).fetch(request);
};

export default {
  fetch: (request) =>
    new URL(request.url).pathname === "/api/v1/live" ? live(request) : handler.fetch(request),
  scheduled: async () => {
    await Promise.all([addDueExpenses(), forgetOldUsage(), forgetUnusedApps()]);
  },
} satisfies ExportedHandler<Env>;

import { DurableObject, exports, waitUntil } from "cloudflare:workers";

/** One per person. Holds their open apps and tells them to sync; it never carries any data. */
export class UserHub extends DurableObject {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Answered without waking the object, so idle connections cost nothing.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  override fetch() {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  ping() {
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send("sync");
      } catch {
        // Already closing. The app syncs again when it reconnects.
      }
    }
  }
}

/** Runs after the response. If it fails, the others still catch up the next time their app wakes. */
export const pingUsers = (userIds: (string | null)[]) => {
  const ids = [...new Set(userIds.filter((id) => id !== null))];
  waitUntil(Promise.allSettled(ids.map((id) => exports.UserHub.getByName(id).ping())));
};

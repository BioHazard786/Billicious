import { buildPushPayload } from "@block65/webcrypto-web-push";
import { DurableObject, env, exports, waitUntil } from "cloudflare:workers";
import { z } from "zod";

import { today } from "@/lib/dates";

import type { Notice } from "@/api/notices";

/** Empty keys switch notifications off, for people who host this without them. */
export const pushKey = env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY ? env.VAPID_PUBLIC_KEY : null;

/** The app says hello every 45 seconds. One that missed two is a phone that went to sleep. */
const STILL_THERE = 100_000;
const MAX_DEVICES = 10;
/** Push services keep a message this long for a phone that is off. */
const KEEP_SECONDS = 3 * 24 * 60 * 60;

/** Only the browsers' own push services, so nobody can make the server call another address. */
const PUSH_HOSTS =
  /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+(\.[a-z0-9-]+)*\.notify\.windows\.com)$/;

const endpoint = z.url({ hostname: PUSH_HOSTS, protocol: /^https$/ }).max(1000);

export const deviceRequest = z.object({
  endpoint,
  keys: z.object({ auth: z.string().max(100), p256dh: z.string().max(200) }),
});
export const forgetRequest = z.object({ endpoint });

type Device = z.infer<typeof deviceRequest>;

/** Tells the hub which session opened a connection. Only the server sets it. */
export const SESSION_HEADER = "X-Session-Id";

/**
 * One per person. Tells their open apps to sync, and sends a notification when none is on screen.
 * The only data it keeps is where to send those.
 */
export class UserHub extends DurableObject {
  constructor(ctx: DurableObjectState, bindings: Env) {
    super(ctx, bindings);
    // Answered without waking the object, so idle connections cost nothing.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS device (endpoint TEXT PRIMARY KEY, auth TEXT NOT NULL, p256dh TEXT NOT NULL, session TEXT);
      CREATE TABLE IF NOT EXISTS reminder (source TEXT PRIMARY KEY, day TEXT NOT NULL);
    `);
    const columns = ctx.storage.sql.exec("PRAGMA table_info(device)").toArray();
    if (!columns.some(({ name }) => name === "session")) {
      ctx.storage.sql.exec("ALTER TABLE device ADD COLUMN session TEXT");
    }
  }

  override fetch(request: Request) {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, [request.headers.get(SESSION_HEADER) ?? ""]);
    server.serializeAttachment(Date.now());
    return new Response(null, { status: 101, webSocket: client });
  }

  /** The app closes its connection when it is hidden, so an open one means someone is looking. */
  private isOnScreen() {
    return this.ctx.getWebSockets().some((socket) => {
      const heard = this.ctx.getWebSocketAutoResponseTimestamp(socket)?.getTime();
      const last = heard ?? Number(socket.deserializeAttachment());
      return socket.readyState === WebSocket.OPEN && Date.now() - last < STILL_THERE;
    });
  }

  async notify(notice?: Notice) {
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send("sync");
      } catch {
        // Already closing. The app syncs again when it reconnects.
      }
    }
    if (notice && !this.isOnScreen()) await this.push(notice);
  }

  /** `source` is who reminds them, and about which group: once a day each. */
  async remind(source: string, notice: Notice) {
    const { sql } = this.ctx.storage;
    if (!pushKey || sql.exec("SELECT 1 FROM device").toArray().length === 0) return "no_device";
    const day = today();
    const [last] = sql.exec("SELECT day FROM reminder WHERE source = ?", source).toArray();
    if (last?.day === day) return "again";
    sql.exec("INSERT OR REPLACE INTO reminder VALUES (?, ?)", source, day);
    await this.push(notice);
    return "sent";
  }

  addDevice({ endpoint: address, keys }: Device, sessionId: string) {
    const { sql } = this.ctx.storage;
    sql.exec(
      "INSERT OR REPLACE INTO device (endpoint, auth, p256dh, session) VALUES (?, ?, ?, ?)",
      address,
      keys.auth,
      keys.p256dh,
      sessionId,
    );
    // Browsers that were wiped never say goodbye.
    sql.exec(
      "DELETE FROM device WHERE rowid NOT IN (SELECT rowid FROM device ORDER BY rowid DESC LIMIT ?)",
      MAX_DEVICES,
    );
  }

  removeDevice(address: string) {
    this.ctx.storage.sql.exec("DELETE FROM device WHERE endpoint = ?", address);
  }

  /** Call it once the session is gone: the app syncs, is refused, and says that it was signed out. */
  forgetSession(sessionId: string) {
    this.ctx.storage.sql.exec("DELETE FROM device WHERE session = ?", sessionId);
    for (const socket of this.ctx.getWebSockets(sessionId)) {
      try {
        socket.send("sync");
        socket.close(1000, "Signed out");
      } catch {
        // Already closing.
      }
    }
  }

  private async push(notice: Notice) {
    if (!pushKey) return;
    const devices = this.ctx.storage.sql
      .exec<{ auth: string; endpoint: string; p256dh: string }>("SELECT * FROM device")
      .toArray();
    await Promise.allSettled(
      devices.map(async ({ auth, endpoint: address, p256dh }) => {
        const request = await buildPushPayload(
          {
            data: { ...notice },
            // A newer one replaces an older one that wasn't delivered yet. 32 characters at most.
            options: {
              topic: notice.tag.replaceAll("-", "").slice(0, 32),
              ttl: KEEP_SECONDS,
              urgency: "high",
            },
          },
          { endpoint: address, expirationTime: null, keys: { auth, p256dh } },
          { privateKey: env.VAPID_PRIVATE_KEY, publicKey: pushKey, subject: env.BETTER_AUTH_URL },
        );
        const { status } = await fetch(address, request);
        if (status === 404 || status === 410) this.removeDevice(address);
        else if (status >= 400) console.error("Push refused", new URL(address).host, status);
      }),
    );
  }
}

export const hubOf = (userId: string) => exports.UserHub.getByName(userId);

/** Runs after the response. If it fails, the others still catch up the next time their app wakes. */
export const tellUsers = (userIds: (string | null)[], notices?: Map<string, Notice>) => {
  const ids = [...new Set(userIds.filter((id) => id !== null))];
  waitUntil(Promise.allSettled(ids.map((id) => hubOf(id).notify(notices?.get(id)))));
};

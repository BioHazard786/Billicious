import { createFileRoute } from "@tanstack/react-router";

import { readBody, signedIn } from "@/api/http";
import { deviceRequest, forgetRequest, hubOf } from "@/api/hub";

/** Where this person wants notifications. */
export const Route = createFileRoute("/api/v1/devices")({
  server: {
    handlers: {
      DELETE: signedIn(async ({ request, user }) => {
        await hubOf(user.id).removeDevice((await readBody(request, forgetRequest)).endpoint);
        return { ok: true };
      }),
      POST: signedIn(async ({ request, sessionId, user }) => {
        await hubOf(user.id).addDevice(await readBody(request, deviceRequest), sessionId);
        return { ok: true };
      }),
    },
  },
});

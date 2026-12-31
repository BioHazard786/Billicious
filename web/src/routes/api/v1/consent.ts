import { createFileRoute } from "@tanstack/react-router";

import { consentRequest, readConsent } from "@/api/apps";
import { readBody, signedIn } from "@/api/http";

/** What the consent page shows about the app that wants to connect. */
export const Route = createFileRoute("/api/v1/consent")({
  server: {
    handlers: {
      POST: signedIn(async ({ request }) =>
        readConsent((await readBody(request, consentRequest)).query, request.headers),
      ),
    },
  },
});

import { passkeyClient } from "@better-auth/passkey/client";
import { inferAdditionalFields, usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  plugins: [
    passkeyClient(),
    usernameClient(),
    inferAdditionalFields({ user: { upiId: { required: false, type: "string" } } }),
  ],
});

import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { passkeyClient } from "@better-auth/passkey/client";
import {
  inferAdditionalFields,
  lastLoginMethodClient,
  usernameClient,
} from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  plugins: [
    passkeyClient(),
    usernameClient(),
    lastLoginMethodClient(),
    // Passes an app's request along with the sign-in, so that it goes on afterwards.
    oauthProviderClient(),
    inferAdditionalFields({ user: { upiId: { required: false, type: "string" } } }),
  ],
});

import { google } from "better-auth/social-providers";

type Google = ReturnType<typeof google>;
type Tokens = Parameters<Google["getUserInfo"]>[0];

interface PeoplePhotos {
  photos?: { default?: boolean; metadata?: { primary?: boolean } }[];
}

const PHOTOS_URL = "https://people.googleapis.com/v1/people/me?personFields=photos";

/**
 * Whether Google made the photo up (a letter on a flat colour). Any failure is a
 * "no": the People API is optional, and a photo must never block a sign-in.
 */
const hasDefaultPhoto = async (accessToken: string) => {
  try {
    const response = await fetch(PHOTOS_URL, {
      headers: { authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) {
      return false;
    }
    const { photos } = await response.json<PeoplePhotos>();
    return photos?.find((p) => p.metadata?.primary)?.default === true;
  } catch {
    return false;
  }
};

/** Better Auth's own Google profile, minus the photo when it is only Google's default. */
export const googleUserInfo =
  (options: { clientId: string; clientSecret: string }) => async (token: Tokens) => {
    const info = await google(options).getUserInfo(token);
    // The Android app signs in with an ID token alone, so there is nothing to ask with.
    if (info?.user.image && token.accessToken && (await hasDefaultPhoto(token.accessToken))) {
      // Empty, not undefined: Better Auth skips undefined and would keep the old photo.
      return { ...info, user: { ...info.user, image: "" } };
    }
    return info;
  };

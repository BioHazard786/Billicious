import { redirect } from "@tanstack/react-router";

import { clearAiSettings } from "@/lib/ai/settings";
import { forgetSpeech } from "@/lib/ai/speech";
import { authClient } from "@/lib/auth-client";
import { forgetWaiting } from "@/lib/photos";
import { checkPush, turnOffPush } from "@/lib/push";
import { forgetShared } from "@/lib/shared";
import { openStore, type CachedUser, type Store } from "@/lib/store/store";

const KEY = "billicious-user";

/** Who was last signed in here, so the app opens without a connection. */
const readUser = (): CachedUser | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
};

export const rememberUser = ({ email, id, image, name }: CachedUser) =>
  localStorage.setItem(KEY, JSON.stringify({ email, id, image, name }));

/** Whoever opens the app next is looked up again. */
export const forgetUser = () => localStorage.removeItem(KEY);

let opening: Promise<Store> | undefined;

/** Opens this person's data, or sends them to sign in and back to `path` afterwards. */
export const enterApp = async (path: string): Promise<Store> => {
  if (!opening) {
    let user = readUser();
    if (!user) {
      const { data } = await authClient.getSession();
      if (!data) throw redirect({ search: { redirect: path }, to: "/login" });
      user = data.user;
      rememberUser(user);
    }
    opening = openStore(user);
    checkPush(user.id).catch(console.warn);
    // Signing out in another tab must not leave this one open.
    window.addEventListener("storage", (event) => {
      if (event.key === KEY && event.newValue === null) location.assign("/login");
    });
  }
  return opening;
};

/** Ends the session, then removes everything saved on this device. */
export const leaveApp = async (store: Store) => {
  // First, because the server only forgets this device for someone who is signed in.
  await turnOffPush().catch(console.warn);
  const { error } = await authClient.signOut();
  if (error) throw new Error(error.message);
  forgetUser();
  clearAiSettings();
  forgetSpeech();
  // Gives other tabs a moment to let go of the files.
  await new Promise((resolve) => setTimeout(resolve, 300));
  await forgetWaiting();
  await forgetShared();
  await store.erase().catch(console.error);
  location.assign("/login");
};

/** Only paths inside this app, so a crafted sign-in link can't send someone to another site. */
export const safePath = (path: unknown) => {
  if (typeof path !== "string") return "/";
  try {
    const base = "https://app.invalid";
    const url = new URL(path, base);
    return path.startsWith("/") && url.origin === base ? url.pathname + url.search + url.hash : "/";
  } catch {
    return "/";
  }
};

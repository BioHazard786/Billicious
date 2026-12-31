const CHATGPT = "https://chatgpt.com/connector_platform_oauth_redirect";

/**
 * ChatGPT's IDE and desktop apps add a window number to the address they registered. Only that is
 * let through: accepting any changed address could send a sign-in code to someone else.
 */
export const allowRedirectUri = (uri: string, registered: readonly string[], exactMatch: boolean) =>
  exactMatch ||
  (registered.includes(CHATGPT) &&
    uri.startsWith(`${CHATGPT}?`) &&
    /^windowId=[\w-]+$/u.test(uri.slice(CHATGPT.length + 1)));

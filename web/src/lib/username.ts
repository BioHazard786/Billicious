export const USERNAME_MAX = 20;

/** What Better Auth's username plugin accepts, for `pattern` on a text box. */
export const USERNAME_PATTERN = `[a-zA-Z0-9_.]{3,${USERNAME_MAX}}`;

/** The name in "@sara", or null when it can't be one. */
export const readUsername = (text: string) => {
  const name = text.trim().replace(/^@/, "").toLowerCase();
  return new RegExp(`^${USERNAME_PATTERN}$`).test(name) ? name : null;
};

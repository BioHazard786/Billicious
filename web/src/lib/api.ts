import type { ErrorCode } from "@/api/http";

/** The server answered, and said no. */
export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | "unknown",
  ) {
    super(code);
  }

  /** Sending the same thing again would get the same answer. */
  get isFinal() {
    return [403, 404, 409, 422].includes(this.status);
  }
}

const answerOf = async <T>(response: Response): Promise<T> => {
  if (response.ok) return response.json<T>();
  const answer = await response.json<{ error?: ErrorCode }>().catch(() => null);
  throw new ApiFailure(response.status, answer?.error ?? "unknown");
};

export const api = async <T>(
  method: "DELETE" | "GET" | "POST",
  path: string,
  body?: unknown,
): Promise<T> =>
  answerOf<T>(
    await fetch(`/api/v1/${path}`, {
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: { "Content-Type": "application/json" },
      method,
      signal: AbortSignal.timeout(20_000),
    }),
  );

/** `url` is the whole address. Slow phones get longer than for other requests. */
export const sendPhoto = async (url: string, photo: Blob) =>
  answerOf(
    await fetch(url, {
      body: photo,
      headers: { "Content-Type": "image/jpeg" },
      method: "PUT",
      signal: AbortSignal.timeout(60_000),
    }),
  );

/** This tab cannot keep a change safe until there is a connection, because another one owns the queue. */
export class SecondTabOffline extends Error {}

export const MESSAGES: Partial<Record<ApiFailure["code"], string>> = {
  busy: "Too many people are changing this group right now. Try again.",
  conflict: "Someone else changed this first.",
  declined: "They said no to this group. Share the link if they change their mind.",
  in_recurring: "They are part of a repeating expense. Change or delete it first.",
  invalid: "The server didn’t accept this change.",
  limit: "That’s the limit for today. Try again tomorrow.",
  not_allowed: "Only the group’s owner can do that.",
  not_found: "This group is gone, or you’re no longer in it.",
  not_settled: "They still owe or are owed money. Settle up first.",
  reminded: "You already reminded them today.",
  someone_left: "Someone in this split has left the group. Add it again without them.",
  signed_out: "Sign in again to continue.",
  too_many_invites: "You have too many open invites. Wait for some answers first.",
  unavailable: "That isn’t available right now. Try again later.",
};

export const describeError = (error: unknown) =>
  (error instanceof SecondTabOffline
    ? "You’re offline, and another Billicious tab is the one that can save. Use that tab, or connect."
    : undefined) ??
  (error instanceof ApiFailure ? MESSAGES[error.code] : undefined) ??
  (navigator.onLine
    ? "Something went wrong. Try again."
    : "You’re offline. Connect and try again.");

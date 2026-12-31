import type { z } from "zod";

import { auth } from "@/lib/auth";

export type ErrorCode =
  | "signed_out"
  | "not_found"
  | "not_allowed"
  | "conflict"
  | "invalid"
  | "not_settled"
  | "in_recurring"
  | "declined"
  | "reminded"
  | "someone_left"
  | "too_many_invites"
  | "busy"
  | "limit"
  | "unavailable";

const STATUS: Record<ErrorCode, number> = {
  busy: 503,
  conflict: 409,
  declined: 422,
  in_recurring: 422,
  invalid: 422,
  limit: 429,
  not_allowed: 403,
  not_found: 404,
  not_settled: 422,
  reminded: 429,
  signed_out: 401,
  someone_left: 422,
  too_many_invites: 422,
  unavailable: 503,
};

/** Reaches the client as `{ error: code }` with the matching status. */
export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode,
    detail: string = code,
  ) {
    super(detail);
  }
}

export interface SessionUser {
  id: string;
  name: string;
}

interface Context<P> {
  params: P;
  request: Request;
  sessionId: string;
  user: SessionUser;
}

/** A route that needs no account. It answers with JSON, unless `run` made its own response. */
export const anyone =
  <P>(run: (context: Pick<Context<P>, "params" | "request">) => Promise<unknown>) =>
  async ({ params, request }: { params: P; request: Request }) => {
    try {
      const result = await run({ params, request });
      if (result instanceof Response) return result;
      return Response.json(result, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      return Response.json(
        { detail: error.message, error: error.code },
        { status: STATUS[error.code] },
      );
    }
  };

/** A route for signed-in people only. */
export const signedIn = <P>(run: (context: Context<P>) => Promise<unknown>) =>
  anyone<P>(async ({ params, request }) => {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) throw new ApiError("signed_out");
    return run({ params, request, sessionId: session.session.id, user: session.user });
  });

const MAX_BODY = 256 * 1024;

export const readBody = async <T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<z.infer<T>> => {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) {
    throw new ApiError("invalid", "Too large");
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new ApiError("invalid", issue && `${issue.path.join(".")}: ${issue.message}`);
  }
  return parsed.data;
};

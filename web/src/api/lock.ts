import { eq, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";

import { db } from "@/db";
import { group } from "@/db/schema";

import { ApiError } from "@/api/http";

const LOST_RACE = "NOT NULL constraint failed: group.seq";

/**
 * D1 has no interactive transactions. Put this first in a batch: if anyone wrote to the group since
 * it was read, `seq` becomes null, the column refuses it, and the whole batch is undone.
 */
export const lockGroup = (groupId: string, seq: number) =>
  db
    .update(group)
    .set({ seq: sql`CASE WHEN ${group.seq} = ${seq} THEN ${group.seq} + 1 ELSE NULL END` })
    .where(eq(group.id, groupId));

const lostRace = (error: unknown): boolean =>
  error instanceof Error && (error.message.includes(LOST_RACE) || lostRace(error.cause));

/** Runs `attempt` again from its first read when someone else wrote in between. */
export const withRetry = async <T>(attempt: () => Promise<T>): Promise<T> => {
  for (let tries = 0; tries < 4; tries += 1) {
    try {
      return await attempt();
    } catch (error) {
      if (!lostRace(error)) throw error;
    }
  }
  throw new ApiError("busy");
};

export type Statement = BatchItem<"sqlite">;

export const runBatch = (first: Statement, ...rest: Statement[]) => db.batch([first, ...rest]);

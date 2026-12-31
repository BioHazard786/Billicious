import { env } from "cloudflare:workers";
import { lt, sql } from "drizzle-orm";

import { db } from "@/db";
import { aiUsage } from "@/db/schema";
import { chatRequest, parseReading, type ReadRequest } from "@/lib/ai/reading";
import { addDays, today } from "@/lib/dates";

import { ApiError } from "@/api/http";

const MODEL = "@cf/google/gemma-4-26b-a4b-it";
/** A reading costs about 25 of the 10,000 free units a day, so this stays inside them. */
const PER_DAY = 250;
const PER_PERSON = 25;
/** Holds everyone's count, next to the counts by user id. */
const EVERYONE = "*";

/** Counts one more use today and says how many that makes. */
export const countUse = (userId: string) =>
  db
    .insert(aiUsage)
    .values({ count: 1, day: today(), userId })
    .onConflictDoUpdate({
      set: { count: sql`${aiUsage.count} + 1` },
      target: [aiUsage.userId, aiUsage.day],
    })
    .returning({ count: aiUsage.count });

/** Turns text into an expense with Workers AI. Photos are never accepted here. */
export const readWithCloud = async (userId: string, request: ReadRequest) => {
  const [mine] = await countUse(userId);
  if (!mine || mine.count > PER_PERSON) throw new ApiError("limit");
  const [all] = await countUse(EVERYONE);
  if (!all || all.count > PER_DAY) throw new ApiError("limit");
  try {
    const answer = await env.AI.run(MODEL, {
      ...chatRequest(request),
      chat_template_kwargs: { enable_thinking: false },
      max_completion_tokens: 2000,
    });
    return parseReading("choices" in answer ? answer.choices[0]?.message.content : "");
  } catch (error) {
    console.error(error);
    throw new ApiError("unavailable", "Cloud AI could not read this");
  }
};

export const forgetOldUsage = () => db.delete(aiUsage).where(lt(aiUsage.day, addDays(today(), -2)));

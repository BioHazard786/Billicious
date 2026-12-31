import { desc, eq, lte } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { rate } from "@/db/schema";
import { today } from "@/lib/dates";

import { ApiError } from "@/api/http";

const SOURCE = "https://api.frankfurter.dev/v2/rates";
/** Today's rates can still change, so they are fetched again after this long. */
const STALE_MS = 6 * 60 * 60 * 1000;

const answer = z.array(z.object({ quote: z.string(), rate: z.number().positive() })).min(1);

const download = async (date: string) => {
  const response = await fetch(`${SOURCE}?base=EUR&date=${date}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Rates answered ${response.status}`);
  const rows = answer.parse(await response.json());
  return { EUR: 1, ...Object.fromEntries(rows.map((row) => [row.quote, row.rate])) };
};

/** How much of each currency one euro buys on a day, or on the last day we know of. */
export const ratesFor = async (wanted: string) => {
  const now = today();
  const date = wanted > now ? now : wanted;
  const [saved] = await db.select().from(rate).where(eq(rate.date, date));
  if (saved && (date < now || Date.now() - saved.fetchedAt < STALE_MS)) return saved;
  try {
    const row = { date, fetchedAt: Date.now(), rates: await download(date) };
    await db.insert(rate).values(row).onConflictDoUpdate({ set: row, target: rate.date });
    return row;
  } catch (error) {
    console.error(error);
    const [older] = await db
      .select()
      .from(rate)
      .where(lte(rate.date, date))
      .orderBy(desc(rate.date))
      .limit(1);
    if (!older) throw new ApiError("unavailable", "Exchange rates could not be loaded");
    return older;
  }
};

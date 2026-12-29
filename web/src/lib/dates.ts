import type { FREQUENCIES } from "@/db/schema";

export type Frequency = (typeof FREQUENCIES)[number];

const DAY_MS = 86_400_000;

const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/** Today on this device's calendar, as yyyy-mm-dd. */
export const today = (now = new Date()) => isoDay(now.getTime() - now.getTimezoneOffset() * 60_000);

export const addDays = (date: string, days: number) => isoDay(Date.parse(date) + days * DAY_MS);

const occurrence = (start: string, frequency: Frequency, count: number) => {
  if (frequency === "weekly") return addDays(start, count * 7);
  const [year = 0, month = 1, day = 1] = start.split("-").map(Number);
  const monthIndex = month - 1 + count * (frequency === "yearly" ? 12 : 1);
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return isoDay(Date.UTC(year, monthIndex, Math.min(day, lastDay)));
};

/** The first date after `after` in a series that began on `start`. */
export const nextOccurrence = (start: string, frequency: Frequency, after: string) => {
  const days = Math.max(0, (Date.parse(after) - Date.parse(start)) / DAY_MS);
  // Start a little early, so the loop below runs a few times at most.
  let count = Math.max(1, Math.floor(days / { monthly: 31, weekly: 7, yearly: 366 }[frequency]));
  while (occurrence(start, frequency, count) <= after) count += 1;
  return occurrence(start, frequency, count);
};

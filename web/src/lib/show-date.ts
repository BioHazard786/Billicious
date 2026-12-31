import { addDays, today } from "@/lib/dates";

// Calendar days have no time zone, so they are read and shown as UTC.
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(undefined, { ...options, timeZone: "UTC" }).format(Date.parse(date));

export const showDate = (date: string) => format(date, { dateStyle: "medium" });
export const showMonth = (date: string) => format(date, { month: "long", year: "numeric" });

/** Under a chart, where a year of months only has room for a letter each. */
export const showShortMonth = (month: string, count: number) =>
  format(`${month}-01`, { month: count > 8 ? "narrow" : "short" });

/** "December", or "December 2025" when that isn't this year. */
export const showMonthName = (month: string, now = today()) =>
  month.slice(0, 4) === now.slice(0, 4)
    ? format(`${month}-01`, { month: "long" })
    : showMonth(`${month}-01`);

/** The seven days, Monday first. */
export const WEEKDAYS = Array.from({ length: 7 }, (_, at) => ({
  long: format(`2024-01-0${at + 1}`, { weekday: "long" }),
  short: format(`2024-01-0${at + 1}`, { weekday: "narrow" }),
}));

/** A day as a list heading. The year shows only when it isn't this one. */
export const showDay = (date: string, now = today()) =>
  date === now
    ? "Today"
    : date === addDays(now, -1)
      ? "Yesterday"
      : format(date, {
          day: "numeric",
          month: "long",
          year: date.slice(0, 4) === now.slice(0, 4) ? undefined : "numeric",
        });

/** When something happened, as this device's clock shows it. */
export const showTime = (time: number) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(time);

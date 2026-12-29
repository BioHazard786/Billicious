// Calendar days have no time zone, so they are read and shown as UTC.
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(undefined, { ...options, timeZone: "UTC" }).format(Date.parse(date));

export const showDate = (date: string) => format(date, { dateStyle: "medium" });
export const showMonth = (date: string) => format(date, { month: "long", year: "numeric" });

/** When something happened, as this device's clock shows it. */
export const showTime = (time: number) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(time);

import { expect, test } from "bun:test";

import { nextOccurrence, today } from "@/lib/dates";

test("the 31st comes back after shorter months", () => {
  expect(nextOccurrence("2026-01-31", "monthly", "2026-01-31")).toBe("2026-02-28");
  expect(nextOccurrence("2026-01-31", "monthly", "2026-02-28")).toBe("2026-03-31");
  expect(nextOccurrence("2024-02-29", "yearly", "2024-02-29")).toBe("2025-02-28");
  expect(nextOccurrence("2024-02-29", "yearly", "2027-12-01")).toBe("2028-02-29");
});

test("weekly and long gaps", () => {
  expect(nextOccurrence("2026-12-28", "weekly", "2026-12-28")).toBe("2027-01-04");
  expect(nextOccurrence("2000-01-15", "monthly", "2026-12-15")).toBe("2027-01-15");
  expect(nextOccurrence("2027-01-10", "weekly", "2026-01-01")).toBe("2027-01-17");
});

test("today follows the device's calendar", () => {
  const evening = new Date("2026-12-29T20:00:00Z");
  evening.getTimezoneOffset = () => -330;
  expect(today(evening)).toBe("2026-12-30");
});

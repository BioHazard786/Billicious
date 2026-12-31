import { expect, test } from "bun:test";

import { showDay } from "@/lib/show-date";

test("a day heading is relative when recent and has a year when old", () => {
  expect(showDay("2026-01-01", "2026-01-01")).toBe("Today");
  expect(showDay("2025-12-31", "2026-01-01")).toBe("Yesterday");
  expect(showDay("2026-03-19", "2026-05-01")).not.toContain("2026");
  expect(showDay("2025-03-19", "2026-05-01")).toContain("2025");
});

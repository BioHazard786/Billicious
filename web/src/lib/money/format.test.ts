import { expect, test } from "bun:test";

import { formatMoney } from "@/lib/money/format";

test("uses each currency's own decimal places", () => {
  expect(formatMoney(123_456, "INR", "en-IN")).toBe("₹1,234.56");
  expect(formatMoney(240_000, "INR", "en-IN")).toBe("₹2,400");
  expect(formatMoney(1234, "JPY", "en-US")).toBe("¥1,234");
  expect(formatMoney(1234, "KWD", "en-US")).toContain("1.234");
});

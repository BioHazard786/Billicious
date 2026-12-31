import { expect, test } from "bun:test";

import { safePath } from "@/lib/safe-path";

test("keeps paths inside the app and drops everything else", () => {
  expect(safePath("/join/abc?x=1")).toBe("/join/abc?x=1");
  for (const bad of [
    "//evil.com",
    "/\\evil.com",
    "/\t/evil.com",
    "https://evil.com",
    "javascript:alert(1)",
    undefined,
  ]) {
    expect(safePath(bad)).toBe("/");
  }
});

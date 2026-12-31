import { expect, it } from "bun:test";

import { readUsername } from "@/lib/username";

it("reads a username with or without the @", () => {
  expect(readUsername(" @Sara.K_1 ")).toBe("sara.k_1");
  expect(readUsername("sara")).toBe("sara");
  for (const bad of ["@", "ab", "sara khan", "a".repeat(21), "sara/../x"]) {
    expect(readUsername(bad)).toBeNull();
  }
});

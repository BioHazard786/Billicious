import { expect, test } from "bun:test";

import { parseMethod } from "@/lib/sign-in-method";

test("only known ways to sign in count as the last one", () => {
  expect(parseMethod("email")).toBe("email");
  expect(parseMethod("google")).toBe("google");
  expect(parseMethod("passkey")).toBe("passkey");
  for (const odd of [null, "", "Google", "github", "<b>email</b>"]) {
    expect(parseMethod(odd)).toBeNull();
  }
});

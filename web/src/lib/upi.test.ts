import { expect, test } from "bun:test";

import { isUpiId, upiLink } from "@/lib/upi";

test("a UPI link carries the exact amount in rupees", () => {
  expect(upiLink({ amount: 50_005, id: "sara.k@okaxis", name: "Sara & Co" })).toBe(
    "upi://pay?pa=sara.k@okaxis&pn=Sara%20%26%20Co&am=500.05&cu=INR&tn=Billicious",
  );
});

test("only what looks like a UPI ID is one, so nothing else gets into the link", () => {
  expect(["sara@okaxis", "98765-43210@ybl", "a_b.c@upi"].every(isUpiId)).toBe(true);
  expect(["sara", "sara@mail.com", "sara@ok&am=1", "sara@", "@upi", "a b@upi"].some(isUpiId)).toBe(
    false,
  );
});

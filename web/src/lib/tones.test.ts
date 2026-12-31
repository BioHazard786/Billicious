import { expect, test } from "bun:test";

import { tonesOf } from "@/lib/tones";

// All eight want the same color.
const groups = Array.from({ length: 8 }, (_, index) => ({
  createdAt: index,
  id: `00000007-${index}`,
}));

test("gives seven groups seven colors, then starts again", () => {
  const tones = [...tonesOf(groups).values()];
  expect(new Set(tones.slice(0, 7)).size).toBe(7);
  expect(tones[7]).toBe(tones[0]);
});

test("a new group never repaints the older ones, in whatever order they arrive", () => {
  const before = tonesOf(groups.slice(0, 5));
  const after = tonesOf(groups.toReversed());
  for (const [id, tone] of before) expect(after.get(id)).toBe(tone);
});

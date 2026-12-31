import { expect, test } from "bun:test";

import { placeInFan, pointedAt } from "@/lib/fan";

const all = [0, 1, 2, 3];

test("sliding towards an action chooses it", () => {
  for (const index of all) {
    const { x, y } = placeInFan(index, 4);
    expect(pointedAt({ x, y }, 4)).toBe(index);
    // Half the way is enough, and too far still counts.
    expect(pointedAt({ x: x / 2, y: y / 2 }, 4)).toBe(index);
    expect(pointedAt({ x: x * 2, y: y * 2 }, 4)).toBe(index);
  }
});

test("on the plus, or away from the actions, nothing is chosen", () => {
  expect(pointedAt({ x: 0, y: 0 }, 4)).toBeNull();
  expect(pointedAt({ x: -20, y: -30 }, 4)).toBeNull();
  for (const [x, y] of [
    [100, 0],
    [100, -100],
    [0, 100],
    [-60, 100],
  ] as const) {
    expect(pointedAt({ x, y }, 4)).toBeNull();
  }
});

test("the actions stay on a small phone and don't lie on each other", () => {
  const places = all.map((index) => placeInFan(index, 4));
  for (const [index, { x, y }] of places.entries()) {
    // The plus is 46 px from the right edge of a phone that is at least 320 px wide.
    expect(x - 28).toBeGreaterThan(46 - 320);
    expect(x + 28).toBeLessThan(46);
    const next = places[index + 1];
    if (next) expect(Math.hypot(next.x - x, next.y - y)).toBeGreaterThan(70);
  }
});

import { expect, test } from "bun:test";

import { findRupee, inkOf } from "@/lib/ai/rupee";

/** Three rows and columns for each character, so it is as big as in a real picture. */
const line = (drawing: string[]) => {
  const rows = drawing.flatMap((row) => {
    const wide = [...row].flatMap((dot) => [dot, dot, dot]);
    return [wide, wide, wide];
  });
  const dots = rows.flat().map((dot) => Number(dot === "#"));
  return { height: rows.length, ink: Uint8Array.from(dots), width: rows[0]?.length ?? 0 };
};
const SEVEN = ["######", ".....#", "....#.", "....#.", "...#..", "...#..", "..#...", "..#..."];
const RUPEE = ["######", "...#..", "######", "....#.", "####..", ".#....", "..#...", "...#.."];
const TWO = [".####.", "#....#", ".....#", "....#.", "...#..", "..#...", ".#....", "######"];
const FIVE = ["######", "#.....", "######", ".....#", ".....#", ".....#", "#....#", ".####."];
const E = ["######", "#.....", "#.....", "#.....", "#####.", "#.....", "#.....", "######"];
const beside = (...glyphs: string[][]) =>
  SEVEN.map((_, row) => glyphs.map((glyph) => glyph[row]).join(".."));

test("finds a ₹ among digits, and nothing else that looks like one", () => {
  expect(findRupee(line(beside(TWO, RUPEE, SEVEN)))).toEqual({
    end: 42,
    isFirst: false,
    start: 24,
  });
  expect(findRupee(line(beside(RUPEE, SEVEN)))).toEqual({ end: 18, isFirst: true, start: 0 });
  expect(findRupee(line(beside(TWO, FIVE, SEVEN, E)))).toBeNull();
  expect(findRupee(line(["......"]))).toBeNull();
});

test("tells letters from the page, light or dark", () => {
  const grey = (...values: number[]) =>
    new Uint8ClampedArray(values.flatMap((value) => [value, value, value, 255]));
  expect([...inkOf(grey(250, 250, 20, 250), 4, 1).ink]).toEqual([0, 0, 1, 0]);
  expect([...inkOf(grey(20, 20, 230, 20), 4, 1).ink]).toEqual([0, 0, 1, 0]);
});

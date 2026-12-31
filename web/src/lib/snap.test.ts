import { expect, test } from "bun:test";

import { drawDust, makeDust } from "@/lib/snap";

const WIDTH = 40;
const RED = 0xff0000ff;
/** A red square of 20 by 20 in the middle of nothing. */
const picture = Uint32Array.from({ length: WIDTH * WIDTH }, (_, at) => {
  const x = at % WIDTH;
  const y = Math.floor(at / WIDTH);
  return x >= 10 && x < 30 && y >= 10 && y < 30 ? RED : 0;
});
const inPlace = (out: Uint32Array, fromX: number, toX: number) =>
  out.filter((color, at) => {
    const x = at % WIDTH;
    return color === RED && picture[at] === RED && x >= fromX && x < toX;
  }).length;

test("starts as the picture itself, so nothing jumps", () => {
  const out = new Uint32Array(picture.length);
  expect(drawDust(makeDust(picture, WIDTH, 2, 10), 0, out)).toBe(true);
  expect(out).toEqual(picture);
});

test("the left side leaves first", () => {
  const out = new Uint32Array(picture.length);
  drawDust(makeDust(picture, WIDTH, 2, 10), 350, out);
  expect(inPlace(out, 10, 14)).toBeLessThan(inPlace(out, 26, 30));
  expect(inPlace(out, 28, 30)).toBe(40);
});

test("ends, with nothing left", () => {
  const out = new Uint32Array(picture.length);
  expect(drawDust(makeDust(picture, WIDTH, 2, 10), 2100, out)).toBe(false);
  expect(out.every((color) => color === 0)).toBe(true);
});

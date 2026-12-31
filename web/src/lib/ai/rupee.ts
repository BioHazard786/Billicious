/** One line of text in black and white: `ink` holds a 1 for each pixel of a letter, row by row. */
export interface Line {
  height: number;
  ink: Uint8Array;
  width: number;
}

/** Picks out what differs from the background, be it light or dark. `pixels` is RGBA. */
export const inkOf = (pixels: Uint8ClampedArray, width: number, height: number): Line => {
  const light = new Uint8Array(width * height);
  const seen = Array.from({ length: 16 }, () => 0);
  for (let at = 0; at < light.length; at += 1) {
    const [red = 0, green = 0, blue = 0] = pixels.subarray(at * 4, at * 4 + 3);
    const value = red * 0.3 + green * 0.59 + blue * 0.11;
    light[at] = value;
    seen[value >> 4] = (seen[value >> 4] ?? 0) + 1;
  }
  const page = seen.indexOf(Math.max(...seen)) * 16 + 8;
  const far = light.reduce((most, value) => Math.max(most, Math.abs(value - page)), 0);
  return { height, ink: light.map((value) => Number(Math.abs(value - page) > far / 2)), width };
};

/**
 * Finds a ₹ by its shape: two bars over its full width, one at the top and one a quarter below it,
 * with nothing between them on the left. A 5 has a stroke there, as have E, F, P and R. The reader itself takes it for a 2, a 7 or a Z.
 */
export const findRupee = ({ height, ink, width }: Line) => {
  const has = (x: number, y: number) => ink[y * width + x] === 1;
  const isColumn = (x: number) => {
    for (let y = 0; y < height; y += 1) if (has(x, y)) return true;
    return false;
  };
  let isFirst = true;
  for (let start = 0, end = 0; start < width; start = end + 1, isFirst = false) {
    while (start < width && !isColumn(start)) start += 1;
    end = start;
    while (end < width && isColumn(end)) end += 1;
    const wide = end - start;
    const rows = Array.from({ length: height }, (_, y) => {
      let filled = 0;
      for (let x = start; x < end; x += 1) if (has(x, y)) filled += 1;
      return filled / wide;
    });
    const top = rows.findIndex((share) => share > 0);
    const tall = rows.findLastIndex((share) => share > 0) + 1 - top;
    if (wide < 6 || tall < height / 4 || wide > tall || wide < tall * 0.35) continue;
    const bars: number[] = [];
    for (let y = top; y < top + tall * 0.45; y += 1) {
      if ((rows[y] ?? 0) >= 0.8 && (rows[y - 1] ?? 0) < 0.8) bars.push((y - top) / tall);
    }
    const [first = 1, second = 0] = bars;
    if (bars.length !== 2 || first > 0.1 || second < 0.12 || second > 0.38) continue;
    // Halfway from where the first bar ends to where the second one starts.
    let under = top;
    while ((rows[under] ?? 0) < 0.8) under += 1;
    while ((rows[under] ?? 0) >= 0.8) under += 1;
    const between = Math.floor((under + top + second * tall) / 2);
    let left = start;
    while (left < end && !has(left, between)) left += 1;
    if (left - start >= wide * 0.2) return { end, isFirst, start };
  }
  return null;
};

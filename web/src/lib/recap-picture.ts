import { inkOn, type Look } from "@/lib/categories";

const WIDTH = 1080;
const HEIGHT = 1920;
const EDGE = 90;
const INK = "#163300";
const FAINT = "#565a51";
const PAPER = "#ffffff";
/** The coats, and the confetti. */
const COATS = ["#ffc091", "#f5d565", "#9fdcd0", "#f0b6da", "#a9bbf5", "#c9b8e8", "#f5aaa3"];
const REST = "#b2bfa6";

const display = (size: number) => `900 semi-condensed ${size}px "Archivo Variable"`;
const words = (size: number, weight = 600) => `${weight} ${size}px "Inter Variable"`;

export interface Picture {
  big: string;
  dates: string;
  facts: { amount?: string; label: string; look: Look | null; value: string }[];
  hasConfetti: boolean;
  name: string;
  /** Where the money went, as a bar below the first fact. */
  parts: { amount: number; look: Look | null }[];
  /** Everyone in the photo, each with the drawing of a cat. */
  people: { cat: SVGElement; name: string }[];
  /** The cat on top of the receipt. */
  sitter: SVGElement;
  tone: string;
  under: string;
}

/** The icons of the categories in the app are one file, each a single path. */
export const loadIcons = async () => {
  try {
    const answer = await fetch("/categories.svg");
    return new DOMParser().parseFromString(await answer.text(), "image/svg+xml");
  } catch {
    // Without them each circle shows a letter.
    return null;
  }
};

const LONG_TITLE = 20;

/** A long name goes on two lines, broken at the space closest to its middle. */
export const titleLines = (title: string) => {
  const spaces = [...title.matchAll(/\s+/g)].map(({ index }) => index);
  if (title.length <= LONG_TITLE || spaces.length === 0) return [title];
  const middle = title.length / 2;
  const at = spaces.reduce((best, one) =>
    Math.abs(one - middle) < Math.abs(best - middle) ? one : best,
  );
  return [title.slice(0, at), title.slice(at).trim()];
};

/** The most cats next to each other. With more, a second row stands behind the first. */
const ROW = 5;
const BAND = 130;
const GROUND = HEIGHT - BAND;

/** Where each cat stands: its middle, its feet and its size. The front row comes first. */
export const placeCats = (count: number) => {
  const front = count > ROW ? Math.ceil(count / 2) : count;
  const step = (WIDTH - 60) / front;
  const size = Math.min(step * 1.35, count > ROW ? 275 : 430);
  const rowOf = (many: number, feet: number) =>
    Array.from({ length: many }, (_, at) => ({
      feet,
      middle: WIDTH / 2 + (at - (many - 1) / 2) * step,
      room: step,
      size,
    }));
  return [...rowOf(front, GROUND), ...rowOf(count - front, GROUND - size * 0.62)];
};

/** More than this can't be told apart any more. The text still counts everyone. */
export const MOST_CATS = 2 * ROW;

/** Draws the recap on this device, so nothing is sent anywhere. */
export const drawRecap = async ({
  big,
  dates,
  facts,
  hasConfetti,
  name,
  parts,
  people,
  sitter,
  tone,
  under,
}: Picture) => {
  const texts = [
    big,
    dates,
    name,
    under,
    ...facts.flatMap(({ amount = "", label, value }) => [amount, label, value]),
    ...people.map((one) => one.name),
  ].join("");
  const [icons] = await Promise.all([
    loadIcons(),
    document.fonts.load(display(100), texts.toUpperCase()),
    document.fonts.load(words(40), texts),
    document.fonts.load(words(40, 400), texts),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const paper = canvas.getContext("2d");
  if (!paper) throw new Error("This browser can’t draw");
  const inside = WIDTH - 2 * EDGE;

  const write = (text: string, x: number, y: number, font: string, color = INK) => {
    paper.font = font;
    paper.fillStyle = color;
    paper.fillText(text, x, y);
  };
  const widthOf = (text: string, font: string) => {
    paper.font = font;
    return paper.measureText(text).width;
  };
  const cut = (text: string, font: string, room: number) => {
    if (widthOf(text, font) <= room) return text;
    const letters = [...text];
    while (letters.length > 1 && widthOf(`${letters.join("")}…`, font) > room) letters.pop();
    return `${letters.join("").trimEnd()}…`;
  };
  /** The biggest size at which the text fits on one line. */
  const fit = (text: string, most: number) =>
    Math.min(most, Math.floor((most * inside) / widthOf(text, display(most))));
  const box = (
    color: string,
    x: number,
    y: number,
    width: number,
    height: number,
    round: number | number[],
  ) => {
    paper.fillStyle = color;
    paper.beginPath();
    paper.roundRect(x, y, width, height, round);
    paper.fill();
  };

  const drawCat = (cat: SVGElement, coat: string, middle: number, feet: number, size: number) => {
    paper.save();
    paper.translate(middle - size / 2, feet - size);
    paper.scale(size / 1024, size / 1024);
    for (const path of cat.querySelectorAll("path")) {
      paper.fillStyle = path.classList.contains("fill-[var(--fur,none)]") ? coat : INK;
      const rule = path.getAttribute("fill-rule") === "evenodd" ? "evenodd" : "nonzero";
      paper.fill(new Path2D(path.getAttribute("d") ?? ""), rule);
    }
    paper.restore();
  };
  /** An icon or logo, or the first letter when there is none. */
  const drawIcon = (look: Look, middleX: number, middleY: number, size: number) => {
    const color = inkOn(look.color).startsWith("var") ? INK : PAPER;
    const symbol = look.icon ? icons?.getElementById(look.icon) : null;
    const path = symbol?.querySelector("path")?.getAttribute("d");
    if (!symbol || !path) {
      const letter = look.label.slice(0, 1);
      const font = words(size, 700);
      write(letter, middleX - widthOf(letter, font) / 2, middleY + size * 0.36, font, color);
      return;
    }
    const side = Number(symbol.getAttribute("viewBox")?.split(" ")[2]);
    paper.save();
    paper.translate(middleX - size / 2, middleY - size / 2);
    paper.scale(size / side, size / side);
    paper.fillStyle = color;
    paper.fill(new Path2D(path));
    paper.restore();
  };

  paper.fillStyle = tone;
  paper.fillRect(0, 0, WIDTH, HEIGHT);
  const coats = COATS.filter((color) => color !== tone);

  if (hasConfetti) {
    // Always the same pieces, so the picture doesn't change when it is drawn again.
    for (let piece = 0; piece < 90; piece += 1) {
      paper.save();
      paper.translate((piece * 397) % WIDTH, (piece * 733) % GROUND);
      paper.rotate(piece);
      box(piece % 6 === 0 ? PAPER : coats[piece % coats.length]!, -11, -18, 22, 36, 6);
      paper.restore();
    }
  }

  write(dates, EDGE, 130, words(42));
  const lines = titleLines(name.toUpperCase());
  const longest = lines.reduce((best, line) =>
    widthOf(line, display(100)) > widthOf(best, display(100)) ? line : best,
  );
  const titleSize = Math.max(fit(longest, lines.length > 1 ? 66 : 130), 52);
  lines.forEach((line, at) =>
    write(
      cut(line, display(titleSize), inside),
      EDGE,
      170 + titleSize * (0.8 + at * 0.95),
      display(titleSize),
    ),
  );
  const bigSize = fit(big.toUpperCase(), 300);
  const bigEnd = 335 + bigSize * 0.75;
  write(big.toUpperCase(), EDGE, bigEnd, display(bigSize));

  // The receipt, with a torn edge and a cat on top.
  const row = 150;
  const bar = 120;
  const left = EDGE - 40;
  const paperWidth = inside + 80;
  const top = bigEnd + 200;
  const bottom = top + 45 + facts.length * row + bar;
  // She leans over the last digit, but only so far that it can still be read.
  const sitterSize = 200 + bigSize * 0.18;
  drawCat(sitter, PAPER, WIDTH - EDGE - sitterSize / 2, top + 4, sitterSize);
  const room = inside - sitterSize - 30;
  const underSize = Math.min(42, Math.floor((42 * room) / widthOf(under, words(42))));
  write(under, EDGE, bigEnd + 100, words(underSize));
  box(PAPER, left, top, paperWidth, bottom - top, [56, 56, 0, 0]);
  const teeth = 30;
  paper.beginPath();
  paper.moveTo(left, bottom - 1);
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    const step = paperWidth / teeth;
    paper.lineTo(left + (tooth + 0.5) * step, bottom + 20);
    paper.lineTo(left + (tooth + 1) * step, bottom - 1);
  }
  paper.fill();

  facts.forEach(({ amount, label, look, value }, at) => {
    // The bar is part of the first fact.
    const y = top + 25 + at * row + (at > 0 ? bar : 0);
    if (at > 0) {
      paper.strokeStyle = "#a9afa3";
      paper.lineWidth = 2;
      paper.setLineDash([10, 10]);
      paper.beginPath();
      paper.moveTo(EDGE, y);
      paper.lineTo(WIDTH - EDGE, y);
      paper.stroke();
    }
    const circle = 100;
    if (look) {
      box(look.color, EDGE, y + 25, circle, circle, circle / 2);
      drawIcon(look, EDGE + circle / 2, y + 25 + circle / 2, 54);
    } else if (people[0]) {
      // Whoever paid the most shows their face, the one they have in the photo.
      paper.save();
      paper.beginPath();
      paper.arc(EDGE + circle / 2, y + 25 + circle / 2, circle / 2, 0, 2 * Math.PI);
      paper.clip();
      paper.fillStyle = tone;
      paper.fillRect(EDGE, y + 25, circle, circle);
      drawCat(people[0].cat, coats[0]!, EDGE + circle / 2, y + 25 + circle + 4, 88);
      paper.restore();
    }
    const text = EDGE + circle + 30;
    write(label, text, y + 64, words(34, 400), FAINT);
    const amountFont = display(52);
    const amountWidth = amount ? widthOf(amount, amountFont) + 40 : 0;
    write(cut(value, words(46), WIDTH - EDGE - text - amountWidth), text, y + 118, words(46));
    if (amount) write(amount, WIDTH - EDGE - amountWidth + 40, y + 92, amountFont);
  });

  // Each part has room for its icon, and the rest of the bar is shared out by amount.
  const least = 84;
  const gap = 8;
  const all = parts.reduce((total, { amount }) => total + amount, 0);
  const free = inside - parts.length * least - (parts.length - 1) * gap;
  let x = EDGE;
  parts.forEach(({ amount, look }, at) => {
    const width = least + (amount / all) * free;
    const [start, end] = [at === 0 ? 42 : 14, at === parts.length - 1 ? 42 : 14];
    box(look?.color ?? REST, x, top + 25 + row, width, 84, [start, end, end, start]);
    if (look) drawIcon(look, x + width / 2, top + 25 + row + 42, 46);
    x += width + gap;
  });

  // The group photo. Those with a paw in the air go behind their neighbors.
  const places = placeCats(people.length);
  const placed = people.map((person, at) => ({
    ...person,
    ...places[at]!,
    coat: coats[at % coats.length]!,
  }));
  // The back row first, and in each row whoever paid the most last, so nobody covers them.
  for (const { cat, coat, feet, middle, size } of placed
    .toReversed()
    .toSorted((a, b) => a.feet - b.feet || Number(isWide(b.cat)) - Number(isWide(a.cat)))) {
    drawCat(cat, coat, middle, feet, size);
  }
  paper.fillStyle = INK;
  paper.fillRect(0, GROUND, WIDTH, BAND);
  for (const { feet, middle, name: own, room, size } of placed) {
    const label = cut(own, words(32), room - 50);
    const width = widthOf(label, words(32)) + 40;
    const y = feet === GROUND ? GROUND - 34 : feet - size * 0.36;
    box(INK, middle - width / 2, y - 28, width, 56, 28);
    write(label, middle - width / 2 + 20, y + 11, words(32), tone);
  }

  write("Split with", EDGE, HEIGHT - 48, words(40), tone);
  write("BILLICIOUS", EDGE + widthOf("Split with", words(40)) + 20, HEIGHT - 48, display(60), tone);

  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture"))), "image/png"),
  );
};

/** Its drawing is cut off at the side, which a neighbor can hide. */
const isWide = (cat: SVGElement) => cat.parentElement?.dataset.wide !== undefined;

import { loadIcons } from "@/lib/recap-picture";

/** How long the wind takes from the left edge to the right one, in milliseconds. */
const SWEEP = 750;
const SHORTEST_LIFE = 600;
const LONGEST_LIFE = 1300;

interface Dust {
  /** Side of a grain in pixels. */
  grain: number;
  height: number;
  life: Float32Array;
  /** Where the top left corner of each grain is in the picture. */
  place: Uint32Array;
  reachX: Float32Array;
  reachY: Float32Array;
  source: Uint32Array;
  start: Float32Array;
  width: number;
}

/** Cuts a picture into grains. Each knows when it leaves, where to, and how long it lasts. */
export const makeDust = (
  source: Uint32Array,
  width: number,
  grain: number,
  /** How far a grain flies at most, in pixels. */
  reach: number,
): Dust => {
  const height = source.length / width;
  const place: number[] = [];
  let left = width;
  let right = 0;
  for (let y = 0; y + grain <= height; y += grain) {
    for (let x = 0; x + grain <= width; x += grain) {
      if (!source[y * width + x]) continue;
      place.push(y * width + x);
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
  }
  const start = new Float32Array(place.length);
  const life = new Float32Array(place.length);
  const reachX = new Float32Array(place.length);
  const reachY = new Float32Array(place.length);
  place.forEach((at, index) => {
    const x = ((at % width) - left) / Math.max(1, right - left);
    const angle = Math.random() * 2 * Math.PI;
    const far = reach * (0.2 + 0.8 * Math.random());
    start[index] = SWEEP * (0.75 * x + 0.25 * Math.random());
    life[index] = SHORTEST_LIFE + (LONGEST_LIFE - SHORTEST_LIFE) * Math.random();
    // Every way, but more to the right and up, where the wind blows.
    reachX[index] = far * (0.7 * Math.cos(angle) + 0.3);
    reachY[index] = far * (0.7 * Math.sin(angle) - 0.4);
  });
  return {
    grain,
    height,
    life,
    place: Uint32Array.from(place),
    reachX,
    reachY,
    source,
    start,
    width,
  };
};

/** Draws the dust as it is after `time`. Says whether any is left. */
export const drawDust = (dust: Dust, time: number, out: Uint32Array) => {
  const { grain, height, life, place, reachX, reachY, source, start, width } = dust;
  out.fill(0);
  let isLeft = false;
  for (let index = 0; index < place.length; index += 1) {
    const gone = Math.max(0, (time - start[index]!) / life[index]!);
    if (gone >= 1) continue;
    isLeft = true;
    const from = place[index]!;
    const moved = gone ** 1.5;
    const x = (from % width) + Math.round(reachX[index]! * moved);
    const y = Math.floor(from / width) + Math.round(reachY[index]! * moved);
    const size = Math.ceil(grain * (1 - gone / 2));
    if (x < 0 || y < 0 || x + size > width || y + size > height) continue;
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        const color = source[from + row * width + column]!;
        // The highest byte is how solid the pixel is.
        const solid = Math.round((color >>> 24) * (1 - gone));
        out[(y + row) * width + x + column] = ((color & 0xffffff) | (solid << 24)) >>> 0;
      }
    }
  }
  return isLeft;
};

const isSeen = (color: string) => color !== "transparent" && !/[,/] 0\)$/.test(color);

/**
 * Paints what a simple part of the page looks like: colors, dashed lines, words, icons, pictures of
 * our own. Browsers have no way to photograph an element. shortcut: no shadows, gradients or
 * pictures from other sites, until something that has them turns to dust.
 */
const paint = (paper: CanvasRenderingContext2D, root: HTMLElement, icons: Document | null) => {
  const zoom = root.getBoundingClientRect().width / root.offsetWidth;

  const paintShape = (shape: SVGGeometryElement) => {
    const matrix = shape.getScreenCTM();
    if (!matrix || shape.closest("mask, defs")) return;
    const { fill, stroke, strokeWidth } = getComputedStyle(shape);
    const path = new Path2D(shape.getAttribute("d") ?? undefined);
    if (shape instanceof SVGRectElement) {
      const { height, rx, width, x, y } = shape;
      const round = Math.min(rx.baseVal.value, width.baseVal.value / 2);
      path.roundRect(
        x.baseVal.value,
        y.baseVal.value,
        width.baseVal.value,
        height.baseVal.value,
        round,
      );
    }
    paper.save();
    paper.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
    if (fill !== "none") {
      paper.fillStyle = fill;
      paper.fill(path);
    }
    if (stroke !== "none") {
      paper.strokeStyle = stroke;
      paper.lineWidth = Number.parseFloat(strokeWidth);
      paper.stroke(path);
    }
    paper.restore();
  };

  const paintIcon = (use: SVGUseElement) => {
    const symbol = icons?.getElementById(use.href.baseVal.split("#")[1] ?? "");
    const drawing = symbol?.querySelector("path")?.getAttribute("d");
    const svg = use.ownerSVGElement;
    if (!symbol || !drawing || !svg) return;
    const box = svg.getBoundingClientRect();
    const size = Number(symbol.getAttribute("viewBox")?.split(" ")[2]);
    paper.save();
    paper.translate(box.left, box.top);
    paper.scale(box.width / size, box.height / size);
    paper.fillStyle = getComputedStyle(svg).fill;
    paper.fill(new Path2D(drawing));
    paper.restore();
  };

  const paintWords = (text: Text, style: CSSStyleDeclaration) => {
    paper.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    paper.fillStyle = style.color;
    // Word by word, because a line can break between any two.
    for (const { 0: word, index } of text.data.matchAll(/\S+/g)) {
      const range = document.createRange();
      range.setStart(text, index);
      range.setEnd(text, index + word.length);
      const box = range.getBoundingClientRect();
      const size = paper.measureText(word);
      if (!box.width || !size.width) continue;
      paper.save();
      paper.translate(box.left, box.top + size.fontBoundingBoxAscent * zoom);
      // Letter spacing and wide letters aren't in `font`, so it is stretched to what it is.
      paper.scale(box.width / size.width, zoom);
      paper.fillText(word, 0, 0);
      paper.restore();
    }
  };

  const paintElement = (element: Element) => {
    if (element instanceof SVGUseElement) return paintIcon(element);
    if (element instanceof SVGGeometryElement) return paintShape(element);
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    const round = Math.min(
      Number.parseFloat(style.borderTopLeftRadius) * zoom || 0,
      box.width / 2,
      box.height / 2,
    );
    const bottom = Math.min(
      Number.parseFloat(style.borderBottomLeftRadius) * zoom || 0,
      box.width / 2,
      box.height / 2,
    );
    const outline = new Path2D();
    outline.roundRect(box.left, box.top, box.width, box.height, [round, round, bottom, bottom]);

    paper.save();
    if (element instanceof HTMLElement) {
      if (isSeen(style.backgroundColor)) {
        paper.fillStyle = style.backgroundColor;
        paper.fill(outline);
      }
      if (Number.parseFloat(style.borderTopWidth) > 0) {
        paper.strokeStyle = style.borderTopColor;
        paper.lineWidth = Number.parseFloat(style.borderTopWidth);
        paper.setLineDash(style.borderTopStyle === "dashed" ? [3, 3] : []);
        const top = new Path2D();
        top.moveTo(box.left, box.top);
        top.lineTo(box.right, box.top);
        paper.stroke(Number.parseFloat(style.borderBottomWidth) > 0 ? outline : top);
      }
    }
    if (style.overflow !== "visible" || element instanceof HTMLImageElement) paper.clip(outline);
    if (
      element instanceof HTMLImageElement &&
      element.naturalWidth > 0 &&
      // A picture from another site would make the whole canvas unreadable.
      new URL(element.currentSrc).origin === location.origin
    ) {
      paper.drawImage(element, box.left, box.top, box.width, box.height);
    }
    for (const child of element.childNodes) {
      if (child instanceof Text) paintWords(child, style);
      else if (child instanceof Element) paintElement(child);
    }
    paper.restore();
  };
  paintElement(root);
};

/** The bottom of a receipt, as `torn` in `styles.css` cuts it. */
const tear = (paper: CanvasRenderingContext2D, { bottom, left, width }: DOMRect) => {
  const tooth = 8;
  const count = Math.round(width / (2 * tooth));
  paper.save();
  paper.globalCompositeOperation = "destination-out";
  paper.beginPath();
  for (let at = -0.5; at < count; at += 1) {
    paper.moveTo(left + (at * width) / count, bottom + 1);
    paper.lineTo(left + ((at + 0.5) * width) / count, bottom - tooth);
    paper.lineTo(left + ((at + 1) * width) / count, bottom + 1);
  }
  paper.fill();
  paper.restore();
};

/** How far outside the receipt the dust can still be seen. */
const MARGIN = 90;

/**
 * Photographs a receipt that is about to go. The answer turns it to dust, right where it was, while
 * whatever it lay on closes. Nothing happens for people who asked for less motion.
 */
export const readySnap = async (receipt: HTMLElement) => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const icons = await loadIcons();
  const box = receipt.getBoundingClientRect();
  // Only what can be seen: the rest is scrolled away, or lies under the bar with the title.
  const frame = receipt.closest(".overflow-y-auto");
  const above = frame?.querySelector(".sticky")?.getBoundingClientRect().bottom ?? 0;
  const below = Math.min(innerHeight, frame?.getBoundingClientRect().bottom ?? innerHeight);

  const left = Math.max(0, Math.floor(box.left - MARGIN));
  const top = Math.max(0, Math.floor(Math.max(box.top, above) - MARGIN));
  const width = Math.min(innerWidth, Math.ceil(box.right + MARGIN)) - left;
  const height = Math.min(innerHeight, Math.ceil(Math.min(box.bottom, below) + MARGIN)) - top;
  const scale = Math.min(2, Math.max(1, Math.round(devicePixelRatio)));
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const paper = canvas.getContext("2d", { willReadFrequently: true });
  if (!paper || box.bottom <= above || box.top >= below) return () => {};

  paper.scale(scale, scale);
  paper.translate(-left, -top);
  paper.beginPath();
  paper.rect(box.left, above, box.width, below - above);
  paper.clip();
  paint(paper, receipt, icons);
  tear(paper, box);
  const picture = paper.getImageData(0, 0, canvas.width, canvas.height);
  const dust = makeDust(
    new Uint32Array(picture.data.buffer),
    canvas.width,
    scale === 1 ? 2 : 3,
    MARGIN * scale,
  );
  const next = paper.createImageData(canvas.width, canvas.height);
  const pixels = new Uint32Array(next.data.buffer);

  return () => {
    canvas.ariaHidden = "true";
    canvas.style.cssText = `position:fixed;left:${left}px;top:${top}px;width:${width}px;height:${height}px;z-index:100;pointer-events:none`;
    document.body.appendChild(canvas);
    receipt.style.visibility = "hidden";
    const start = performance.now();
    const draw = (now: number) => {
      const isLeft = drawDust(dust, now - start, pixels);
      paper.putImageData(next, 0, 0);
      if (isLeft) requestAnimationFrame(draw);
      else canvas.remove();
    };
    draw(start);
  };
};

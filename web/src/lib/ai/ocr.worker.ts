import * as ort from "onnxruntime-web";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { PaddleOcrService, type PaddleOcrResult } from "ppu-paddle-ocr/web";

import { findRupee, inkOf } from "@/lib/ai/rupee";

// The library would load this from another company's server.
ort.env.wasm.wasmPaths = { wasm: wasmUrl };

// Read best of four on real receipts: every total, in about a second each. Latin letters only.
const service = new PaddleOcrService({
  model: {
    charactersDictionary: "/ocr/ppocrv5-en-dict.txt",
    detection: "/ocr/ppocrv5-det.ort",
    recognition: "/ocr/ppocrv5-en-rec.ort",
  },
  session: { executionProviders: ["wasm"], graphOptimizationLevel: "all" },
});
let ready: Promise<void> | undefined;

type Part = PaddleOcrResult["lines"][number][number];

/** Below this it is mostly noise, such as a logo. */
const SURE = 0.5;

/** The text, with every ₹ in its place. The reader makes ₹8,550 into 28,550. */
const readLines = async (data: ArrayBuffer, lines: Part[][]) => {
  const image = await createImageBitmap(new Blob([data]));
  const canvas = new OffscreenCanvas(image.width, image.height);
  const paper = canvas.getContext("2d", { willReadFrequently: true });
  paper?.drawImage(image, 0, 0);

  const read = async ({ box, confidence, text }: Part) => {
    const plain = confidence < SURE ? "" : text;
    if (!paper) return plain;
    // From a little further left, because the box can start in the middle of a ₹.
    const x = Math.max(0, Math.floor(box.x - box.height / 2));
    const y = Math.max(0, Math.floor(box.y));
    const width = Math.min(image.width - x, Math.ceil(box.x + box.width) - x);
    const height = Math.min(image.height - y, Math.ceil(box.height));
    if (width < 1 || height < 1) return plain;
    const pixels = paper.getImageData(x, y, width, height).data;
    const rupee = findRupee(inkOf(pixels, width, height));
    if (!rupee) return plain;
    // Painted over with the page's color. Cutting it off would leave no margin before the number.
    const [red, green, blue] = pixels;
    paper.fillStyle = `rgb(${red} ${green} ${blue})`;
    paper.fillRect(x + rupee.start - 1, y, rupee.end - rupee.start + 2, height);
    const painted = await (await canvas.convertToBlob()).arrayBuffer();
    const [after, before] = await service.recognizeBoxes(painted, [
      { height, width: width - rupee.start, x: x + rupee.start, y },
      // The reader sees letters in an empty box.
      ...(rupee.isFirst ? [] : [{ height, width: rupee.start, x, y }]),
    ]);
    const amount = after && after.confidence >= SURE ? after.text.trim() : "";
    return /^\d/.test(amount) ? `${before?.text.trim() ?? ""} ₹${amount}`.trim() : plain;
  };

  const texts: string[] = [];
  for (const line of lines) {
    const parts: string[] = [];
    for (const part of line) parts.push(await read(part));
    texts.push(parts.filter(Boolean).join(" "));
  }
  return texts.filter(Boolean).join("\n");
};

self.onmessage = async ({ data }: MessageEvent<ArrayBuffer>) => {
  try {
    ready ??= service.initialize();
    await ready;
    // Reading several lines at a time garbles them, and isn't faster here.
    const { lines } = await service.recognize(data, { minimumConfidence: 0, recBatchSize: 1 });
    self.postMessage({ text: await readLines(data, lines) });
  } catch (error) {
    // Lets the next try download again.
    ready = undefined;
    self.postMessage({ error: String(error) });
  }
};

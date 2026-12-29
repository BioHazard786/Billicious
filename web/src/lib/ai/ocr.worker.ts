import * as ort from "onnxruntime-web";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { PaddleOcrService } from "ppu-paddle-ocr/web";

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

self.onmessage = async ({ data }: MessageEvent<ArrayBuffer>) => {
  try {
    ready ??= service.initialize();
    await ready;
    const { text } = await service.recognize(data);
    self.postMessage({ text });
  } catch (error) {
    // Lets the next try download again.
    ready = undefined;
    self.postMessage({ error: String(error) });
  }
};

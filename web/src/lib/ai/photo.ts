interface Size {
  /** Cuts out the middle. */
  isSquare?: boolean;
  longestSide: number;
  quality: number;
}

/** Sharp enough to read small print. */
const TO_READ: Size = { longestSide: 2000, quality: 0.9 };
/** About 300 kB. The server takes at most 1 MB. */
export const TO_KEEP: Size = { longestSide: 1400, quality: 0.65 };
export const FACE: Size = { isSquare: true, longestSide: 512, quality: 0.85 };

/** Turns the photo upright and makes it smaller. Also drops what it says about where it was taken. */
export const preparePhoto = async (
  file: Blob,
  { isSquare, longestSide, quality }: Size = TO_READ,
) => {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const side = Math.min(image.width, image.height);
  const [width, height] = isSquare ? [side, side] : [image.width, image.height];
  const scale = Math.min(1, longestSide / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const paper = canvas.getContext("2d");
  if (paper) {
    // A JPEG has no transparency, which would turn black.
    paper.fillStyle = "white";
    paper.fillRect(0, 0, canvas.width, canvas.height);
    paper.drawImage(
      image,
      (image.width - width) / 2,
      (image.height - height) / 2,
      width,
      height,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  }
  image.close();
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The photo could not be read"))),
      "image/jpeg",
      quality,
    ),
  );
};

/** Reads the text on this device. shortcut: sideways photos read badly, until people run into it. */
export const readText = async (photo: Blob) => {
  const worker = new Worker(new URL("./ocr.worker.ts", import.meta.url), { type: "module" });
  try {
    const bytes = await photo.arrayBuffer();
    return await new Promise<string>((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<{ error: string } | { text: string }>) =>
        "text" in data ? resolve(data.text) : reject(new Error(data.error));
      worker.onerror = (event) => reject(new Error(event.message || "The reader didn’t start"));
      worker.postMessage(bytes, [bytes]);
    });
  } finally {
    // Gives back its memory, which matters on phones.
    worker.terminate();
  }
};

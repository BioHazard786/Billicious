const LONGEST_SIDE = 2000;

/** Turns the photo upright and makes it smaller. Also drops what it says about where it was taken. */
export const preparePhoto = async (file: Blob) => {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The photo could not be read"))),
      "image/jpeg",
      0.9,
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

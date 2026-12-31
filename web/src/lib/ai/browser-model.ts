import { instructions, parseReading, readingJsonSchema, type ReadRequest } from "@/lib/ai/reading";

/** The model built into desktop Chrome. Not in TypeScript's own types yet. */
interface Session {
  destroy: () => void;
  prompt: (
    messages: {
      content: { type: "image" | "text"; value: Blob | string }[];
      role: "system" | "user";
    }[],
    options: { responseConstraint: unknown; signal: AbortSignal },
  ) => Promise<string>;
}
interface Options {
  expectedInputs: { languages?: string[]; type: "image" | "text" }[];
  expectedOutputs: { languages: string[]; type: "text" }[];
}
declare const LanguageModel:
  | {
      availability: (
        options: Options,
      ) => Promise<"available" | "downloadable" | "downloading" | "unavailable">;
      create: (
        options: Options & {
          monitor?: (monitor: Pick<EventTarget, "addEventListener">) => void;
        },
      ) => Promise<Session>;
    }
  | undefined;

const OPTIONS: Options = {
  expectedInputs: [{ languages: ["en"], type: "text" }, { type: "image" }],
  expectedOutputs: [{ languages: ["en"], type: "text" }],
};

export const browserModelStatus = async () => {
  if (typeof LanguageModel === "undefined") return "unavailable";
  return LanguageModel.availability(OPTIONS).catch(() => "unavailable" as const);
};

/** Several gigabytes, so only when someone asks for it. `onProgress` gets 0 to 1. */
export const downloadBrowserModel = async (onProgress: (part: number) => void) => {
  if (typeof LanguageModel === "undefined") throw new Error("This browser has no model");
  const session = await LanguageModel.create({
    ...OPTIONS,
    monitor: (monitor) =>
      monitor.addEventListener("downloadprogress", (event) =>
        onProgress((event as ProgressEvent).loaded),
      ),
  });
  session.destroy();
};

export const askBrowserModel = async (request: ReadRequest, photo?: Blob) => {
  if (typeof LanguageModel === "undefined") throw new Error("This browser has no model");
  const session = await LanguageModel.create(OPTIONS);
  try {
    const answer = await session.prompt(
      [
        { content: [{ type: "text", value: instructions(request) }], role: "system" },
        {
          content: [
            photo ? { type: "image", value: photo } : { type: "text", value: request.text },
          ],
          role: "user",
        },
      ],
      { responseConstraint: readingJsonSchema, signal: AbortSignal.timeout(90_000) },
    );
    return parseReading(answer);
  } finally {
    session.destroy();
  }
};

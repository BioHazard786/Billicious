import { api, ApiFailure } from "@/lib/api";

import { askBrowserModel, browserModelStatus } from "@/lib/ai/browser-model";
import { askOwnServer } from "@/lib/ai/own-server";
import { preparePhoto, readText } from "@/lib/ai/photo";
import type { ReadRequest, Reading } from "@/lib/ai/reading";
import { isMoneyIn, readReceiptByRules, readSentenceByRules } from "@/lib/ai/rules";
import { readAiSettings } from "@/lib/ai/settings";

export type Step = "photo" | "thinking";
type Context = Omit<ReadRequest, "kind" | "text">;

export interface Result {
  /** Something that went wrong on the way, although there is a result. */
  note?: string;
  reading: Reading;
}

/** The screenshot or message is about money someone sent you. */
export class MoneyIn extends Error {}

/** What to tell someone whose photo or sentence couldn't be read. */
export const whyUnread = (error: unknown) =>
  error instanceof MoneyIn
    ? "This is money you received, not an expense. If a friend paid you back, use “Settle up” in the group. If it’s a refund, choose Refund and type it in."
    : navigator.onLine
      ? "That photo couldn’t be read. Try another one, or type it in."
      : "The first scan needs a connection. After that it works offline.";

/** Your own server first, then the browser's model, then the cloud if allowed, then plain rules. */
const understand = async (request: ReadRequest, noteSoFar?: string): Promise<Result> => {
  if (isMoneyIn(request.text)) throw new MoneyIn();
  const { cloud, server } = readAiSettings();
  let note = noteSoFar;
  if (server && !note) {
    try {
      return { reading: await askOwnServer(server, request) };
    } catch (error) {
      console.warn(error);
      note = "Your AI server didn’t give a usable answer, so this was read without it.";
    }
  }
  if ((await browserModelStatus()) === "available") {
    try {
      return { note, reading: await askBrowserModel(request) };
    } catch (error) {
      console.warn(error);
    }
  }
  if (cloud) {
    try {
      return { note, reading: await api<Reading>("POST", "ai/parse", request) };
    } catch (error) {
      console.warn(error);
      note ??=
        error instanceof ApiFailure && error.code === "limit"
          ? "Cloud AI is used up for today, so this was read without it."
          : "Cloud AI couldn’t be reached, so this was read without it.";
    }
  }
  const read = request.kind === "receipt" ? readReceiptByRules : readSentenceByRules;
  return { note, reading: read(request) };
};

export const readSentence = (text: string, context: Context) =>
  understand({ ...context, kind: "sentence", text });

/** The photo itself only ever goes to your own server or a model on this device. */
export const readReceipt = async (
  file: Blob,
  context: Context,
  onStep: (step: Step) => void,
): Promise<Result> => {
  onStep("photo");
  const photo = await preparePhoto(file);
  const request = { ...context, kind: "receipt" as const, text: "" };
  const { server } = readAiSettings();
  let note: string | undefined;
  if (server?.sees) {
    try {
      return { reading: await askOwnServer(server, request, photo) };
    } catch (error) {
      console.warn(error);
      note = "Your AI server didn’t give a usable answer, so this was read without it.";
    }
  }
  if ((!server || note) && (await browserModelStatus()) === "available") {
    try {
      return { note, reading: await askBrowserModel(request, photo) };
    } catch (error) {
      console.warn(error);
    }
  }
  const text = (await readText(photo)).trim().slice(0, 6000);
  if (!text) throw new Error("No text");
  onStep("thinking");
  return understand({ ...request, text }, note);
};

import type { Reading } from "@/lib/ai/reading";
import type { Draft } from "@/lib/draft";

/** What the next form starts with. Only in memory: it can hold a photo, and it is gone after a reload. */
export interface Start {
  /** For the full form. */
  draft?: Partial<Draft>;
  isRefund?: boolean;
  /** The receipt it came from. */
  photo?: File;
  reading?: Reading;
  speak?: boolean;
  text?: string;
}

let next: Start = {};

export const startWith = (start: Start) => {
  next = start;
};

/** Safe to call while rendering. Call `forgetStart` once the form is on screen. */
export const readStart = () => next;

export const forgetStart = () => {
  next = {};
};

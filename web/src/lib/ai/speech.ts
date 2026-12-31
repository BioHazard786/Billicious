interface Recognition extends EventTarget {
  interimResults: boolean;
  lang: string;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  /** Keeps the sound on this device. */
  processLocally?: boolean;
  start: () => void;
  stop: () => void;
}
interface RecognitionClass {
  new (): Recognition;
  available?: (options: { langs: string[]; processLocally: boolean }) => Promise<string>;
}

const findClass = () => {
  const scope = globalThis as unknown as Record<string, RecognitionClass | undefined>;
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
};

/** Set once someone chose to speak after reading where the sound goes. */
const KNOWS = "billicious-speech";
export const knowsWhereSpeechGoes = () => localStorage.getItem(KNOWS) !== null;
export const forgetSpeech = () => localStorage.removeItem(KNOWS);

/** "local" when speech stays on this device, "remote" when the browser's maker gets to hear it. */
export const speechSupport = async (): Promise<"local" | "none" | "remote"> => {
  const Recognizer = findClass();
  if (!Recognizer) return "none";
  const status = await Recognizer.available?.({
    langs: [navigator.language],
    processLocally: true,
  }).catch(() => null);
  return status === "available" ? "local" : "remote";
};

/** Listens until there is a pause. Returns how to stop earlier. */
export const startListening = ({
  isLocal,
  onEnd,
  onText,
}: {
  isLocal: boolean;
  onEnd: (failure?: string) => void;
  onText: (text: string) => void;
}) => {
  const Recognizer = findClass();
  if (!Recognizer) return () => {};
  const recognition = new Recognizer();
  let failure: string | undefined;
  recognition.lang = navigator.language;
  recognition.interimResults = true;
  if (isLocal) recognition.processLocally = true;
  recognition.onresult = ({ results }) =>
    onText(Array.from(results, (result) => result[0]?.transcript ?? "").join(""));
  recognition.onerror = ({ error }) => {
    if (error === "aborted") return;
    failure =
      error === "not-allowed"
        ? "The microphone is blocked. Allow it in your browser’s settings for this site."
        : error === "no-speech"
          ? "Nothing was heard. Try again."
          : "Speech isn’t working right now. Type it instead.";
  };
  recognition.onend = () => onEnd(failure);
  if (!isLocal) localStorage.setItem(KNOWS, "1");
  recognition.start();
  return () => recognition.stop();
};

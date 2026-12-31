import { useEffect, useState } from "react";

import { speechSupport, startListening } from "@/lib/ai/speech";

/** Listens to someone, and turns the microphone off when they leave the page. */
export const useSpeech = ({
  onFailure,
  onText,
}: {
  onFailure: (message: string) => void;
  /** Everything heard so far. */
  onText: (heard: string) => void;
}) => {
  const [support, setSupport] = useState<Awaited<ReturnType<typeof speechSupport>>>("none");
  const [stop, setStop] = useState<(() => void) | null>(null);

  useEffect(() => {
    void speechSupport().then(setSupport);
  }, []);
  useEffect(() => () => stop?.(), [stop]);

  const listen = () => {
    const end = startListening({
      isLocal: support === "local",
      onEnd: (failure) => {
        setStop(null);
        if (failure) onFailure(failure);
      },
      onText,
    });
    setStop(() => end);
  };
  return { listen, stop, support };
};

export const SPEECH_NOTE =
  "Speaking sends the sound to your browser’s maker, who turns it into text.";

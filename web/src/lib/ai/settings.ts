const KEY = "billicious-ai";

export interface AiSettings {
  /** Lets text, never photos, go to Workers AI. */
  cloud: boolean;
  server: {
    /** Stays on this device. */
    key: string;
    model: string;
    /** The model can look at photos. */
    sees: boolean;
    /** Up to and including `/v1`. */
    url: string;
  } | null;
}

export const readAiSettings = (): AiSettings => {
  try {
    return { cloud: false, server: null, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return { cloud: false, server: null };
  }
};

export const saveAiSettings = (settings: AiSettings) =>
  localStorage.setItem(KEY, JSON.stringify(settings));

export const clearAiSettings = () => localStorage.removeItem(KEY);

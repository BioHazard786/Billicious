import { api } from "@/lib/api";

export interface DayRates {
  date: string;
  /** How much of each currency one euro buys. */
  rates: Record<string, number>;
}

const KEY = "billicious-rates";
const loaded = new Map<string, DayRates>();

const lastKnown = (): DayRates | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
};

/** That day's rates, or the last ones this device saw. Null when it never saw any. */
export const loadRates = async (date: string): Promise<DayRates | null> => {
  const known = loaded.get(date);
  if (known) return known;
  try {
    const fresh = await api<DayRates>("GET", `rates/${date}`);
    loaded.set(date, fresh);
    localStorage.setItem(KEY, JSON.stringify(fresh));
    return fresh;
  } catch {
    return lastKnown();
  }
};

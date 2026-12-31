import { useEffect, useState } from "react";

import { crossRate } from "@/lib/draft";
import { loadRates, type DayRates } from "@/lib/rates";

/** What one unit of `from` was worth in `to` that day. "" without a rate, or when both are the same. */
export const useRate = (from: string, to: string, date: string) => {
  const isForeign = from !== to;
  // Kept with the day it was asked for, so that an old answer never counts for a new day.
  const [found, setFound] = useState<{ day: DayRates | null; for: string }>();
  useEffect(() => {
    if (!isForeign) return;
    let isCurrent = true;
    void loadRates(date).then((day) => {
      if (isCurrent) setFound({ day, for: date });
    });
    return () => {
      isCurrent = false;
    };
  }, [date, isForeign]);

  const isLoading = isForeign && found?.for !== date;
  const day = isForeign && !isLoading ? found?.day : null;
  const rate = (day && crossRate(day.rates, from, to)) ?? "";
  return { date: rate && day ? day.date : null, isLoading, rate };
};

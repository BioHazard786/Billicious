/** Where the actions around the plus button lie: from straight up to the left, seen from its middle. */
const FROM = 94;
const TO = 172;
const RADIUS = 168;
/** Closer than this the thumb is still on the plus. */
const NEAR = 48;

const angleOf = (index: number, count: number) => FROM + (index * (TO - FROM)) / (count - 1);

/** In pixels, with `y` growing downwards as on a screen. */
export const placeInFan = (index: number, count: number) => {
  const angle = (angleOf(index, count) * Math.PI) / 180;
  return { x: Math.round(RADIUS * Math.cos(angle)), y: Math.round(-RADIUS * Math.sin(angle)) };
};

/**
 * The action the thumb points at, or null. Only the direction counts, so a short slide is enough, and
 * so is one that goes too far.
 */
export const pointedAt = ({ x, y }: { x: number; y: number }, count: number): number | null => {
  if (Math.hypot(x, y) < NEAR) return null;
  // 0 is to the right, 90 is up. Below the line on the left it goes on past 180.
  const angle = ((Math.atan2(-y, x) * 180) / Math.PI + 360) % 360;
  const step = (TO - FROM) / (count - 1);
  const index = Math.round((angle - FROM) / step);
  return index >= 0 && index < count ? index : null;
};

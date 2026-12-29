// Order matters: Edge and Opera also say "Chrome"; Chrome also says "Safari".
const BROWSERS: [RegExp, string][] = [
  [/Edg(?:e|A|iOS)?\//u, "Edge"],
  [/OPR\/|Opera/u, "Opera"],
  [/Firefox\/|FxiOS\//u, "Firefox"],
  [/Chrome\/|CriOS\//u, "Chrome"],
  [/Safari\//u, "Safari"],
];

// iPhone, iPad and Android first: they also mention Mac OS X or Linux.
const SYSTEMS: [RegExp, string][] = [
  [/iPhone/u, "iOS"],
  [/iPad/u, "iPadOS"],
  [/Android/u, "Android"],
  [/Windows/u, "Windows"],
  [/Mac OS X|Macintosh/u, "macOS"],
  [/CrOS/u, "ChromeOS"],
  [/Linux|X11/u, "Linux"],
];

const kindOf = (userAgent: string) => {
  if (/iPad|Android(?!.*Mobile)/u.test(userAgent)) {
    return "tablet";
  }
  return /iPhone|Mobile/u.test(userAgent) ? "mobile" : "desktop";
};

const firstMatch = (table: [RegExp, string][], userAgent: string) =>
  table.find(([pattern]) => pattern.test(userAgent))?.[1];

/** A short label such as "Chrome on Windows", and the kind of device for its icon. */
export const describeDevice = (userAgent: string | null) => {
  const browser = firstMatch(BROWSERS, userAgent ?? "");
  const system = firstMatch(SYSTEMS, userAgent ?? "");
  return {
    kind: kindOf(userAgent ?? ""),
    label: browser && system ? `${browser} on ${system}` : "Unknown device",
  } as const;
};

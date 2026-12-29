import type { Group } from "@/lib/store/store";

/** What a group is painted in. No lime: that color belongs to the app itself. */
const TONES = ["#a9bbf5", "#ffc091", "#f0b6da", "#f5d565", "#9fdcd0", "#c9b8e8", "#f5aaa3"];

/**
 * A color for every group, the same on each device. It comes from the group's ID, and a newer group
 * takes a free color when its own is gone, so two only look alike once all seven are used.
 */
export const tonesOf = (groups: Pick<Group, "createdAt" | "id">[]) => {
  const tones = new Map<string, string>();
  let free: string[] = [];
  for (const { id } of groups.toSorted(
    (a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1),
  )) {
    if (free.length === 0) free = [...TONES];
    const own = free.indexOf(TONES[Number.parseInt(id.slice(0, 8), 16) % TONES.length] ?? "");
    tones.set(id, free.splice(Math.max(own, 0), 1)[0] ?? "");
  }
  return tones;
};

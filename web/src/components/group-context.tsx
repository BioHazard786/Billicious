import { useParams } from "@tanstack/react-router";
import { createContext, useContext } from "react";

import type { GroupData } from "@/lib/store/hooks";

export const GroupContext = createContext<GroupData | null>(null);

/** The group whose screens these are. Set by the `/groups/$groupId` route. */
export const useCurrentGroup = () => {
  const data = useContext(GroupContext);
  if (!data) throw new Error("Used outside a group");
  return data;
};

/** The group in the address, if there is one. The router can't type this without a fixed route. */
export const useGroupId = () => (useParams({ strict: false }) as { groupId?: string }).groupId;

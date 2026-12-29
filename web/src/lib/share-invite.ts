import { toast } from "@/components/ui/toast";

export const inviteLink = (token: string) => `${location.origin}/join/${token}`;

/** Opens the phone's share sheet, or copies the link where there is none. */
export const shareInvite = async (token: string, name: string) => {
  const url = inviteLink(token);
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ text: `Join “${name}” on Billicious`, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    toast.add({ title: "Invite link copied", type: "success" });
  } catch (error) {
    // Closing the share sheet is not a failure.
    if (error instanceof Error && error.name === "AbortError") return;
    toast.add({ description: url, timeout: 0, title: "Copy this link", type: "info" });
  }
};

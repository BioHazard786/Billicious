import { toast } from "@/components/ui/toast";

export const inviteLink = (token: string) => `${location.origin}/join/${token}`;

/** Opens the phone's share sheet, or copies `copy` where there is none. */
const share = async (data: { text: string; url: string }, copy: string, copied: string) => {
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      await navigator.share(data);
      return;
    }
    await navigator.clipboard.writeText(copy);
    toast.add({ title: copied, type: "success" });
  } catch (error) {
    // Closing the share sheet is not a failure.
    if (error instanceof Error && error.name === "AbortError") return;
    toast.add({ description: copy, timeout: 0, title: "Copy this", type: "info" });
  }
};

export const shareInvite = (token: string, name: string) => {
  const url = inviteLink(token);
  return share({ text: `Join “${name}” on Billicious`, url }, url, "Invite link copied");
};

export const shareReminder = (text: string, url: string) =>
  share({ text, url }, `${text} ${url}`, "Message copied. Send it to them.");

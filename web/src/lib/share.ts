import { toast } from "@/components/ui/toast";

export const inviteLink = (token: string) => `${location.origin}/join/${token}`;

export const copyText = async (text: string, copied: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.add({ title: copied, type: "success" });
  } catch {
    toast.add({ description: text, timeout: 0, title: "Copy this", type: "info" });
  }
};

/** Opens the phone's share sheet, or copies `copy` where there is none. */
const share = async (data: { text: string; url: string }, copy: string, copied: string) => {
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share(data);
      return;
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (error instanceof Error && error.name === "AbortError") return;
    }
  }
  await copyText(copy, copied);
};

export const shareInvite = (token: string, name: string) => {
  const url = inviteLink(token);
  return share({ text: `Join “${name}” on Billicious`, url }, url, "Invite link copied");
};

export const shareView = (token: string, name: string) => {
  const url = `${location.origin}/view/${token}`;
  return share({ text: `What “${name}” spent`, url }, url, "View-only link copied");
};

export const shareReminder = (text: string, url: string) =>
  share({ text, url }, `${text} ${url}`, "Message copied. Send it to them.");

import { CameraIcon, TrashIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import { ConfirmButton } from "@/components/confirm-button";
import { ListHeading } from "@/components/page";
import { PhotoButton } from "@/components/photo-button";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { TO_KEEP, preparePhoto } from "@/lib/ai/photo";
import { describeError } from "@/lib/api";
import { useConfig } from "@/lib/config";
import { receiptUrl, waitingPhoto } from "@/lib/photos";
import { setPhoto } from "@/lib/store/actions";
import { useStore } from "@/lib/store/hooks";
import type { Expense } from "@/lib/store/store";
import { cn } from "@/lib/utils";

/** The photo of the receipt, for everyone in the group. Hidden where there is nowhere to keep it. */
export const ExpensePhoto = ({ expense }: { expense: Expense }) => {
  const store = useStore();
  const { photos } = useConfig();

  if (!photos) return null;
  return (
    <section className="mt-8">
      <ListHeading>Photo</ListHeading>
      <div className="mt-4">
        {expense.photo ? (
          <>
            <Photo key={expense.photo} url={receiptUrl(expense.groupId, expense.photo)} />
            <ConfirmButton
              action="Remove"
              className="mt-3"
              description="It is deleted for everyone, and can’t be brought back."
              onConfirm={() => setPhoto(store, expense, null)}
              size="sm"
              title="Remove this photo?"
              variant="ghost"
            >
              <TrashIcon data-icon="inline-start" weight="bold" />
              Remove photo
            </ConfirmButton>
          </>
        ) : (
          <PhotoButton
            onPick={async (file) => {
              try {
                await setPhoto(store, expense, await preparePhoto(file, TO_KEEP));
              } catch (error) {
                toast.add({ title: describeError(error), type: "error" });
              }
            }}
          >
            <CameraIcon data-icon="inline-start" weight="bold" />
            Add a photo of the receipt
          </PhotoButton>
        )}
      </div>
    </section>
  );
};

const Photo = ({ url }: { url: string }) => {
  const [src, setSrc] = useState("");
  const [state, setState] = useState<"failed" | "loading" | "shown">("loading");
  const [isWhole, setIsWhole] = useState(false);

  useEffect(() => {
    let local = "";
    let isOpen = true;
    void waitingPhoto(url).then((photo) => {
      if (!isOpen) return;
      if (photo) local = URL.createObjectURL(photo);
      setSrc(local || url);
    });
    return () => {
      isOpen = false;
      URL.revokeObjectURL(local);
    };
  }, [url]);

  if (state === "failed") {
    return (
      <div className="rounded-3xl bg-card p-5">
        <p className="text-muted-foreground">
          {navigator.onLine
            ? "This photo is still on its way from someone’s phone."
            : "Connect to see this photo."}
        </p>
        <Button
          className="mt-3"
          onClick={() => {
            // The same address again would answer from what the browser remembers.
            setSrc(`${url}?again=${Date.now()}`);
            setState("loading");
          }}
          size="sm"
          variant="secondary"
        >
          Try again
        </Button>
      </div>
    );
  }
  return (
    <button
      aria-expanded={isWhole}
      aria-label={isWhole ? "Show less of the photo" : "Show the whole photo"}
      className={cn(
        "block w-full overflow-hidden rounded-3xl bg-card outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        !isWhole && "h-56",
      )}
      onClick={() => setIsWhole(!isWhole)}
      type="button"
    >
      {src ? (
        <img
          alt="Receipt"
          className={cn("w-full", !isWhole && "h-full object-cover object-top")}
          onError={() => setState("failed")}
          onLoad={() => setState("shown")}
          src={src}
        />
      ) : null}
    </button>
  );
};

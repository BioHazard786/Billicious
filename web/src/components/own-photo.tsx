import { CameraIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { EntityAvatar } from "@/components/entity-avatar";
import { PhotoButton } from "@/components/photo-button";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { FACE, preparePhoto } from "@/lib/ai/photo";
import { api, describeError, sendPhoto } from "@/lib/api";
import { useConfig } from "@/lib/config";
import { useMe, useStore, useStoreStatus } from "@/lib/store/hooks";

/** Your picture under Account, with a way to change it. */
export const OwnPhoto = () => {
  const store = useStore();
  const { online } = useStoreStatus();
  const { photos } = useConfig();
  const me = useMe();
  const [busy, setBusy] = useState(false);
  const image = me ? me.image : store.user.image;
  // One from Google is changed at Google, or covered by one of your own.
  const isOwn = image?.startsWith("/api/") ?? false;

  const change = async (run: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await run();
      await store.pull();
    } catch (error) {
      toast.add({ title: describeError(error), type: "error" });
    }
    setBusy(false);
  };

  return (
    <div className="flex items-end gap-2">
      <EntityAvatar className="size-20" id={store.user.id} image={image} />
      {photos && online ? (
        busy ? (
          <Spinner aria-label="Saving your photo" className="mb-2" />
        ) : (
          <>
            <PhotoButton
              onPick={(file) =>
                void change(async () =>
                  sendPhoto("/api/v1/me/photo", await preparePhoto(file, FACE)),
                )
              }
              size="sm"
            >
              <CameraIcon data-icon="inline-start" weight="bold" />
              {isOwn ? "Change" : "Add a photo"}
            </PhotoButton>
            {isOwn ? (
              <Button
                onClick={() => void change(() => api("DELETE", "me/photo"))}
                size="sm"
                variant="ghost"
              >
                Remove
              </Button>
            ) : null}
          </>
        )
      ) : null}
    </div>
  );
};

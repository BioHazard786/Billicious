import { CopyIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { renderSVG } from "uqr";

import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { formatMoney } from "@/lib/money/format";
import type { Member } from "@/lib/store/store";
import { upiLink } from "@/lib/upi";

/**
 * Pays someone through a UPI app on this phone, or on another one through a code. UPI never says
 * whether it worked, so the payment still has to be saved by hand.
 */
export const UpiPay = ({
  amount,
  onOpen,
  person: { name, upiId },
}: {
  /** In paise. */
  amount: number;
  /** A UPI app was opened. */
  onOpen: () => void;
  person: Pick<Member, "name" | "upiId">;
}) => {
  const [isPhone] = useState(() => matchMedia("(pointer: coarse)").matches);
  if (!upiId) return null;
  const link = upiLink({ amount, id: upiId, name });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      toast.add({ title: "UPI ID copied", type: "success" });
    } catch {
      toast.add({ description: upiId, timeout: 0, title: "Copy this", type: "info" });
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      {isPhone ? (
        <a
          className={buttonVariants({ className: "w-full", size: "lg" })}
          href={link}
          onClick={onOpen}
        >
          Pay {formatMoney(amount, "INR")} with UPI
        </a>
      ) : (
        <>
          <img
            alt={`Code to pay ${name} ${formatMoney(amount, "INR")}`}
            className="size-44 rounded-2xl"
            src={`data:image/svg+xml,${encodeURIComponent(renderSVG(link, { border: 3 }))}`}
          />
          <p className="text-sm text-muted-foreground">Scan it with any UPI app to pay {name}.</p>
        </>
      )}
      <Button className="max-w-full" onClick={copy} size="sm" variant="ghost">
        <CopyIcon data-icon="inline-start" weight="bold" />
        <span className="truncate">{upiId}</span>
      </Button>
    </div>
  );
};

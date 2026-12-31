import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { z } from "zod";

import { AmountInput } from "@/components/amount-input";
import Cash from "@/components/cats/cash";
import Party from "@/components/cats/party";
import { DebtList } from "@/components/debt-list";
import { EntityAvatar } from "@/components/entity-avatar";
import { nameIn } from "@/components/expense-row";
import { useCurrentGroup } from "@/components/group-context";
import { OverlayBar, useClose } from "@/components/overlay";
import { Receipt, ReceiptLine, ReceiptWithCat, lineInput, lineSelect } from "@/components/receipt";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { UpiPay } from "@/components/upi-pay";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { describeError } from "@/lib/api";
import { today } from "@/lib/dates";
import { paymentData } from "@/lib/draft";
import { currencyDigits, formatMoney } from "@/lib/money/format";
import { parseUnits, unitsToText } from "@/lib/money/parse";
import { showDate } from "@/lib/show-date";
import { saveExpense } from "@/lib/store/actions";
import { useStore } from "@/lib/store/hooks";

export const Route = createFileRoute("/_app/_tabs/groups/$groupId/settle")({
  component: Settle,
  validateSearch: z.object({
    amount: z.int().positive().optional().catch(undefined),
    from: z.string().optional().catch(undefined),
    to: z.string().optional().catch(undefined),
  }),
});

type Paid = Pick<Parameters<typeof paymentData>[0], "amount" | "date" | "from" | "to">;

function Settle() {
  const search = Route.useSearch();
  const { debts, group, me, members } = useCurrentGroup();
  const [done, setDone] = useState<Paid>();
  const close = useClose();

  if (done) {
    const isEven = debts.length === 0;
    return (
      <div
        className="flex min-h-full flex-col items-center justify-center overflow-hidden bg-lime px-4 pt-48 pb-10"
        data-lime
      >
        <ReceiptWithCat
          cat={isEven ? Party : Cash}
          className="duration-700 ease-out motion-safe:animate-in motion-safe:slide-in-from-bottom-full"
        >
          <DialogTitle className="mb-6 type-display font-black text-5xl sm:text-6xl">
            {isEven ? "All settled" : "Payment saved"}
          </DialogTitle>
          <ReceiptLine label="Paid by">
            <span className="truncate font-semibold">{nameIn(members, done.from, me.id)}</span>
          </ReceiptLine>
          <ReceiptLine label="Paid to">
            <span className="truncate font-semibold">{nameIn(members, done.to, me.id)}</span>
          </ReceiptLine>
          <ReceiptLine label="Date">
            <span className="font-semibold">{showDate(done.date)}</span>
          </ReceiptLine>
          <ReceiptLine label="Amount">
            <span className="font-semibold tabular-nums">
              {formatMoney(done.amount, group.currency)}
            </span>
          </ReceiptLine>
          <Button className="mt-5 w-full" onClick={close} size="lg">
            Done
          </Button>
          {isEven ? (
            <Link
              className={buttonVariants({
                className: "mt-3 w-full",
                size: "lg",
                variant: "secondary",
              })}
              params={{ groupId: group.id }}
              replace
              search={{ open: "recap" }}
              to="/groups/$groupId"
            >
              Share a recap
            </Link>
          ) : null}
        </ReceiptWithCat>
      </div>
    );
  }
  if (search.from && search.to) {
    return (
      <Payment
        amount={search.amount}
        from={search.from}
        key={search.from + search.to}
        onDone={setDone}
        to={search.to}
      />
    );
  }
  return (
    <>
      <OverlayBar title="Settle up" />
      <div className="px-5 pb-8">
        {debts.length === 0 ? (
          <Empty className="py-14">
            <EmptyHeader>
              <EmptyMedia>
                <Party className="h-48 text-forest dark:text-lime" />
              </EmptyMedia>
              <EmptyDescription>Nobody owes anything here.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <p className="mb-4 text-muted-foreground">
              Pay outside the app, then record it here. Pick who paid.
            </p>
            <DebtList replace />
          </>
        )}
        <AnyPayment />
      </div>
    </>
  );
}

/** For paying someone in advance, or an amount the list doesn't show. */
const AnyPayment = () => {
  const { active, group } = useCurrentGroup();
  const [first, second] = active;
  if (!first || !second) return null;
  return (
    <Link
      className={buttonVariants({ className: "mt-6 w-full", size: "lg", variant: "secondary" })}
      params={{ groupId: group.id }}
      replace
      search={{ from: first.id, to: second.id }}
      to="/groups/$groupId/settle"
    >
      Record another payment
    </Link>
  );
};

const Payment = (given: {
  amount?: number;
  from: string;
  onDone: (paid: Paid) => void;
  to: string;
}) => {
  const store = useStore();
  const { active, group, me, members } = useCurrentGroup();
  const digits = currencyDigits(group.currency);
  const [from, setFrom] = useState(given.from);
  const [to, setTo] = useState(given.to);
  const [text, setText] = useState(given.amount ? unitsToText(given.amount, digits) : "");
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [wentToPay, setWentToPay] = useState(false);
  const other = members.get(to);
  const units = parseUnits(text, digits);
  const canUseUpi =
    from === me.id && to !== me.id && group.currency === "INR" && other?.upiId && units;

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = parseUnits(text, digits);
    if (!amount) return setFailure("Enter an amount");
    if (from === to) return setFailure("Pick two different people");
    setBusy(true);
    setFailure("");
    try {
      await saveExpense(
        store,
        group.id,
        paymentData({ amount, currency: group.currency, date, from, to }),
      );
      given.onDone({ amount, date, from, to });
    } catch (error) {
      setFailure(describeError(error));
      setBusy(false);
    }
  };

  const picker = (label: string, id: string, value: string, set: (id: string) => void) => (
    <ReceiptLine htmlFor={id} label={label}>
      <NativeSelect
        className={lineSelect}
        id={id}
        onChange={(event) => set(event.currentTarget.value)}
        value={value}
      >
        {[...members.values()]
          .filter((member) => active.includes(member) || member.id === value)
          .map((member) => (
            <NativeSelectOption key={member.id} value={member.id}>
              {nameIn(members, member.id, me.id)}
            </NativeSelectOption>
          ))}
      </NativeSelect>
    </ReceiptLine>
  );
  const face = (id: string) => (
    <EntityAvatar
      className="size-16"
      id={members.get(id)?.userId ?? id}
      image={members.get(id)?.image}
    />
  );

  return (
    <>
      <OverlayBar
        back={{ params: { groupId: group.id }, to: "/groups/$groupId/settle" }}
        title="Record a payment"
      />
      <form className="px-5 pb-8" onSubmit={submit}>
        <FieldGroup>
          <Receipt className="@container">
            <div className="flex items-center justify-center gap-4 pt-2">
              {face(from)}
              <Button
                aria-label="Swap who paid"
                className="bg-background"
                onClick={() => {
                  setFrom(to);
                  setTo(from);
                }}
                size="icon"
                variant="ghost"
              >
                <ArrowRightIcon weight="bold" />
              </Button>
              {face(to)}
            </div>
            <label className="mt-6 block text-center text-muted-foreground" htmlFor="amount">
              Amount in {group.currency}
            </label>
            <AmountInput
              autoFocus={!given.amount}
              className="mt-2 mb-6 text-center"
              onChange={setText}
              value={text}
            />
            {picker("Paid by", "from", from, setFrom)}
            {picker("Paid to", "to", to, setTo)}
            <ReceiptLine htmlFor="date" label="Date">
              <Input
                className={lineInput}
                id="date"
                onChange={(event) => setDate(event.currentTarget.value || today())}
                type="date"
                value={date}
              />
            </ReceiptLine>
          </Receipt>
          {canUseUpi ? (
            <UpiPay amount={units} onOpen={() => setWentToPay(true)} person={other} />
          ) : null}
          {failure ? (
            <Alert variant="destructive">
              <AlertTitle>{failure}</AlertTitle>
            </Alert>
          ) : null}
          <Button
            disabled={busy}
            size="lg"
            type="submit"
            variant={canUseUpi && !wentToPay ? "secondary" : "default"}
          >
            {wentToPay ? "It went through, save it" : "Save payment"}
          </Button>
        </FieldGroup>
      </form>
    </>
  );
};

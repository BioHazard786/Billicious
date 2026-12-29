import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { z } from "zod";

import Cash from "@/components/cats/cash";
import Party from "@/components/cats/party";
import { DebtList } from "@/components/debt-list";
import { EntityAvatar } from "@/components/entity-avatar";
import { nameIn } from "@/components/expense-row";
import { useCurrentGroup } from "@/components/group-context";
import { GroupGate } from "@/components/group-gate";
import { Page, TopBar } from "@/components/page";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { describeError } from "@/lib/api";
import { today } from "@/lib/dates";
import { currencyDigits, formatMoney } from "@/lib/money/format";
import { parseUnits, unitsToText } from "@/lib/money/parse";
import { paymentData, saveExpense } from "@/lib/store/actions";
import { useStore } from "@/lib/store/hooks";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/groups/$groupId/settle")({
  component: () => (
    <GroupGate>
      <Settle />
    </GroupGate>
  ),
  validateSearch: z.object({
    amount: z.int().positive().optional().catch(undefined),
    from: z.string().optional().catch(undefined),
    to: z.string().optional().catch(undefined),
  }),
});

function Settle() {
  const search = Route.useSearch();
  const { debts, group } = useCurrentGroup();
  const [done, setDone] = useState("");
  const params = { groupId: group.id };
  const back = { params, to: "/groups/$groupId" } as const;

  if (done) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-lime px-6 text-center text-forest">
        {debts.length === 0 ? <Party className="h-56" /> : <Cash className="h-56" />}
        <h1 className="type-display text-5xl sm:text-7xl">
          {debts.length === 0 ? "All settled" : "Payment saved"}
        </h1>
        <p className="font-medium">{done}</p>
        <Link
          {...back}
          className={cn(buttonVariants({ size: "lg" }), "bg-forest text-lime hover:bg-forest/90")}
        >
          Back to the group
        </Link>
      </main>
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
    <Page narrow>
      <TopBar back={back} title="Settle up" />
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
          <p className="mt-6 mb-4 text-muted-foreground">
            Pay outside the app, then record it here. Pick who paid.
          </p>
          <DebtList />
        </>
      )}
      <AnyPayment />
    </Page>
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
  onDone: (message: string) => void;
  to: string;
}) => {
  const store = useStore();
  const navigate = useNavigate();
  const { active, group, me, members } = useCurrentGroup();
  const digits = currencyDigits(group.currency);
  const [from, setFrom] = useState(given.from);
  const [to, setTo] = useState(given.to);
  const [text, setText] = useState(given.amount ? unitsToText(given.amount, digits) : "");
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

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
      given.onDone(
        `${nameIn(members, from, me.id)} paid ${nameIn(members, to, me.id, "you")} ${formatMoney(amount, group.currency)}.`,
      );
    } catch (error) {
      setFailure(describeError(error));
      setBusy(false);
    }
  };

  const picker = (label: string, id: string, value: string, set: (id: string) => void) => (
    <Field className="min-w-0 flex-1 items-center text-center">
      <EntityAvatar
        className="size-16! self-center"
        id={members.get(value)?.userId ?? value}
        image={members.get(value)?.image}
      />
      <FieldLabel className="justify-center" htmlFor={id}>
        {label}
      </FieldLabel>
      <NativeSelect id={id} onChange={(event) => set(event.currentTarget.value)} value={value}>
        {[...members.values()]
          .filter((member) => active.includes(member) || member.id === value)
          .map((member) => (
            <NativeSelectOption key={member.id} value={member.id}>
              {nameIn(members, member.id, me.id)}
            </NativeSelectOption>
          ))}
      </NativeSelect>
    </Field>
  );

  return (
    <Page narrow>
      <TopBar
        back={{ params: { groupId: group.id }, to: "/groups/$groupId/settle" }}
        title="Record a payment"
      />
      <form className="mt-8" onSubmit={submit}>
        <FieldGroup className="gap-7">
          <div className="flex items-center gap-3">
            {picker("From", "from", from, setFrom)}
            <ArrowRightIcon className="size-6 shrink-0 text-muted-foreground" weight="bold" />
            {picker("To", "to", to, setTo)}
          </div>
          <div className="@container rounded-[2rem] bg-card p-5">
            <label className="text-sm font-semibold" htmlFor="amount">
              Amount in {group.currency}
            </label>
            <input
              autoComplete="off"
              className="mt-2 w-full min-w-0 bg-transparent type-display tabular-nums outline-none placeholder:text-muted-foreground/40"
              id="amount"
              inputMode="decimal"
              onChange={(event) => setText(event.currentTarget.value)}
              placeholder="0"
              style={{ fontSize: `min(4.5rem, ${130 / Math.max(5, text.length)}cqw)` }}
              value={text}
            />
          </div>
          <Field>
            <FieldLabel htmlFor="date">Date</FieldLabel>
            <Input
              id="date"
              onChange={(event) => setDate(event.currentTarget.value || today())}
              type="date"
              value={date}
            />
          </Field>
          {failure ? (
            <Alert variant="destructive">
              <AlertTitle>{failure}</AlertTitle>
            </Alert>
          ) : null}
          <Button disabled={busy} size="lg" type="submit">
            Save payment
          </Button>
          <Button
            onClick={() => navigate({ params: { groupId: group.id }, to: "/groups/$groupId" })}
            size="lg"
            variant="ghost"
          >
            Cancel
          </Button>
        </FieldGroup>
      </form>
    </Page>
  );
};

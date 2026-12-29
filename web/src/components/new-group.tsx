import { XIcon } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { CurrencySelect } from "@/components/currency-select";
import { EntityAvatar } from "@/components/entity-avatar";
import { OverlayBar } from "@/components/overlay";
import { PersonPicker, readPerson } from "@/components/person-picker";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { describeError } from "@/lib/api";
import { guessCurrency } from "@/lib/currencies";
import { MAX_OPS } from "@/lib/ops";
import { createGroup, type NewPerson } from "@/lib/store/actions";
import { friendIn, useStore, useSummaries } from "@/lib/store/hooks";

/** Starts a group, or a running tab with one friend. */
export const NewGroup = ({ isFriend }: { isFriend: boolean }) => {
  const store = useStore();
  const navigate = useNavigate();
  const summaries = useSummaries();
  const [latest] = summaries;
  const [currency, setCurrency] = useState(() => latest?.group.currency ?? guessCurrency());
  const [name, setName] = useState("");
  const [person, setPerson] = useState("");
  const [people, setPeople] = useState<NewPerson[]>([]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const most = isFriend ? 1 : MAX_OPS - 1;
  const except = new Set([
    store.user.id,
    ...people.map(({ userId }) => userId),
    // One tab per friend is enough.
    ...(isFriend
      ? summaries.filter(({ group }) => group.direct).map((summary) => friendIn(summary)?.userId)
      : []),
  ]);

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      let everyone = people;
      // A name still in the box was meant to be added too.
      if (person.trim() && people.length < most) {
        const last = await readPerson(person, store.user.id);
        if (!last.person || except.has(last.person.userId)) {
          setFailure(last.problem ?? `${last.person?.name} is already here.`);
          setBusy(false);
          return;
        }
        everyone = [...people, last.person];
      }
      const [friend] = everyone;
      if (isFriend && !friend) {
        setFailure("Who is it? Type a name or an @username.");
        setBusy(false);
        return;
      }
      const groupId = await createGroup(store, {
        currency,
        direct: isFriend,
        name: (isFriend && friend ? friend.name : name).trim(),
        people: everyone,
      });
      await navigate({ params: { groupId }, replace: true, to: "/groups/$groupId" });
    } catch (error) {
      setFailure(describeError(error));
      setBusy(false);
    }
  };

  return (
    <>
      <OverlayBar title={isFriend ? "Add a friend" : "New group"} />
      <form className="px-5 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]" onSubmit={submit}>
        <FieldGroup>
          {failure ? (
            <Alert variant="destructive">
              <AlertTitle>{failure}</AlertTitle>
            </Alert>
          ) : null}
          {isFriend ? null : (
            <Field>
              <FieldLabel htmlFor="name">Group name</FieldLabel>
              <Input
                autoComplete="off"
                autoFocus
                id="name"
                maxLength={80}
                onChange={(event) => setName(event.currentTarget.value)}
                pattern=".*\S.*"
                placeholder="Goa trip"
                required
                value={name}
              />
            </Field>
          )}
          <Field>
            <FieldLabel htmlFor="person">{isFriend ? "Friend" : "People"}</FieldLabel>
            {people.length < most ? (
              <PersonPicker
                autoFocus={isFriend}
                except={except}
                hint="With an @username they get an invite. A name alone works too, and they can join later."
                id="person"
                onPick={(next) => setPeople([...people, next])}
                onText={setPerson}
                text={person}
              />
            ) : null}
            {people.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {people.map((entry, index) => (
                  <li
                    className="flex h-10 items-center gap-2 rounded-full bg-secondary px-1 text-sm font-medium text-secondary-foreground"
                    // Two people can share a name, and rows hold no state.
                    // eslint-disable-next-line react/no-array-index-key
                    key={index}
                  >
                    {entry.userId ? (
                      <EntityAvatar className="size-8" id={entry.userId} image={entry.image} />
                    ) : (
                      <span className="w-2" />
                    )}
                    {entry.name}
                    <button
                      aria-label={`Remove ${entry.name}`}
                      className="flex size-8 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => setPeople(people.filter((_, other) => other !== index))}
                      type="button"
                    >
                      <XIcon weight="bold" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="currency">Currency</FieldLabel>
            <CurrencySelect
              id="currency"
              onChange={(event) => setCurrency(event.currentTarget.value)}
              value={currency}
            />
            <FieldDescription>
              Balances are kept in this currency, and it can’t be changed later. Expenses can be in
              any currency.
            </FieldDescription>
          </Field>
          <Button disabled={busy} size="lg" type="submit">
            {isFriend ? "Add friend" : "Create group"}
          </Button>
        </FieldGroup>
      </form>
    </>
  );
};

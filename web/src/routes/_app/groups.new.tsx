import { PlusIcon, XIcon } from "@phosphor-icons/react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";

import { CurrencySelect } from "@/components/currency-select";
import { Page, TopBar } from "@/components/page";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { describeError } from "@/lib/api";
import { guessCurrency } from "@/lib/currencies";
import { MAX_OPS } from "@/lib/ops";
import { createGroup } from "@/lib/store/actions";
import { useStore, useSummaries } from "@/lib/store/hooks";

export const Route = createFileRoute("/_app/groups/new")({
  component: NewGroup,
  validateSearch: z.object({ friend: z.boolean().optional().catch(undefined) }),
});

function NewGroup() {
  const { friend: isFriend = false } = Route.useSearch();
  const store = useStore();
  const navigate = useNavigate();
  const [latest] = useSummaries();
  const [currency, setCurrency] = useState(() => latest?.group.currency ?? guessCurrency());
  const [name, setName] = useState("");
  const [person, setPerson] = useState("");
  const [people, setPeople] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const addPerson = () => {
    const next = person.trim();
    if (next && people.length < MAX_OPS - 1) setPeople([...people, next]);
    setPerson("");
  };

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    // A name still in the box was meant to be added too.
    const everyone = person.trim() ? [...people, person.trim()] : people;
    try {
      const groupId = await createGroup(store, {
        currency,
        direct: isFriend,
        name: name.trim(),
        people: isFriend ? [name.trim()] : everyone,
      });
      await navigate({ params: { groupId }, replace: true, to: "/groups/$groupId" });
    } catch (error) {
      setFailure(describeError(error));
      setBusy(false);
    }
  };

  return (
    <Page narrow>
      <TopBar
        back={{ to: isFriend ? "/friends" : "/" }}
        close
        title={isFriend ? "Add a friend" : "New group"}
      />
      <form className="mt-8" onSubmit={submit}>
        <FieldGroup>
          {failure ? (
            <Alert variant="destructive">
              <AlertTitle>{failure}</AlertTitle>
            </Alert>
          ) : null}
          <Field>
            <FieldLabel htmlFor="name">{isFriend ? "Friend’s name" : "Group name"}</FieldLabel>
            <Input
              autoComplete="off"
              autoFocus
              id="name"
              maxLength={80}
              onChange={(event) => setName(event.currentTarget.value)}
              pattern=".*\S.*"
              placeholder={isFriend ? "Sara" : "Goa trip"}
              required
              value={name}
            />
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
          {isFriend ? null : (
            <Field>
              <FieldLabel htmlFor="person">People</FieldLabel>
              <InputGroup>
                <InputGroupInput
                  aria-describedby="people-hint"
                  autoComplete="off"
                  id="person"
                  maxLength={80}
                  onChange={(event) => setPerson(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && person.trim()) {
                      event.preventDefault();
                      addPerson();
                    }
                  }}
                  placeholder="Name"
                  value={person}
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton aria-label="Add person" onClick={addPerson} size="icon-sm">
                    <PlusIcon weight="bold" />
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
              <FieldDescription id="people-hint">
                Nobody needs an account. Each person can claim their name later with the invite
                link.
              </FieldDescription>
              {people.length > 0 ? (
                <ul className="flex flex-wrap gap-2">
                  {people.map((entry, index) => (
                    <li
                      className="flex h-9 items-center gap-1 rounded-full bg-secondary pr-1 pl-4 text-sm font-medium text-secondary-foreground"
                      // Two people can share a name, and rows hold no state.
                      // eslint-disable-next-line react/no-array-index-key
                      key={index}
                    >
                      {entry}
                      <button
                        aria-label={`Remove ${entry}`}
                        className="flex size-7 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          )}
          <Button disabled={busy} size="lg" type="submit">
            {isFriend ? "Add friend" : "Create group"}
          </Button>
        </FieldGroup>
      </form>
    </Page>
  );
}

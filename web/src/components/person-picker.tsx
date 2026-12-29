import { PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { EntityAvatar } from "@/components/entity-avatar";
import { FieldDescription } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import type { Person } from "@/api/people";
import { ApiFailure, api, describeError } from "@/lib/api";
import type { NewPerson } from "@/lib/store/actions";
import { useMates, useStore } from "@/lib/store/hooks";
import { readUsername } from "@/lib/username";

const MOST_SHOWN = 6;

/** Turns what was typed into someone to add. An @username is looked up, anything else is a name. */
export const readPerson = async (
  text: string,
  meId: string,
): Promise<
  { person: NewPerson; problem?: undefined } | { person?: undefined; problem: string }
> => {
  const typed = text.trim();
  if (!typed.startsWith("@")) return { person: { name: typed } };
  const username = readUsername(typed);
  if (!username)
    return { problem: "Usernames have 3 to 20 letters, numbers, dots or underscores." };
  try {
    const { id, image, name } = await api<Person>("GET", `users/${username}`);
    if (id === meId) return { problem: "That’s you." };
    return { person: { image, name, userId: id } };
  } catch (error) {
    return {
      problem:
        error instanceof ApiFailure && error.status === 404
          ? `Nobody here is called @${username}. Check the spelling, or share the link instead.`
          : describeError(error),
    };
  }
};

/** A box for a name or an @username, and below it the people you already share something with. */
export const PersonPicker = ({
  autoFocus,
  except,
  hint,
  id,
  label,
  mustJoin,
  onPick,
  onText,
  text,
}: {
  autoFocus?: boolean;
  /** People who can't be picked, by user id. */
  except: Set<string | null | undefined>;
  hint: string;
  id: string;
  /** For when there is no label on the page. */
  label?: string;
  /** Only people on Billicious, not just a name. */
  mustJoin?: boolean;
  onPick: (person: NewPerson) => unknown;
  onText: (text: string) => void;
  text: string;
}) => {
  const store = useStore();
  const mates = useMates();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const search = text.trim().toLowerCase();
  const shown = mates
    .filter(({ name, userId }) => !except.has(userId) && name.toLowerCase().includes(search))
    .slice(0, MOST_SHOWN);

  const pick = (person: NewPerson) => {
    if (person.userId && except.has(person.userId)) {
      setProblem(`${person.name} is already here.`);
      return;
    }
    setProblem("");
    onText("");
    onPick(person);
  };

  const submit = async () => {
    if (!search || busy) return;
    setBusy(true);
    const { person, problem: found } = await readPerson(
      mustJoin && !search.startsWith("@") ? `@${search}` : text,
      store.user.id,
    );
    setBusy(false);
    if (person) pick(person);
    else setProblem(found);
  };

  return (
    <>
      <InputGroup>
        <InputGroupInput
          aria-describedby={`${id}-hint`}
          aria-invalid={problem ? true : undefined}
          aria-label={label}
          autoCapitalize={mustJoin ? "none" : "words"}
          autoComplete="off"
          autoFocus={autoFocus}
          id={id}
          maxLength={80}
          onChange={(event) => {
            onText(event.currentTarget.value);
            setProblem("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && search) {
              event.preventDefault();
              void submit();
            }
          }}
          placeholder={mustJoin ? "@username" : "Name or @username"}
          value={text}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            aria-label="Add person"
            disabled={busy}
            onClick={() => void submit()}
            size="icon-sm"
          >
            {busy ? <Spinner /> : <PlusIcon weight="bold" />}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <FieldDescription
        className={problem ? "text-destructive" : undefined}
        id={`${id}-hint`}
        role={problem ? "alert" : undefined}
      >
        {problem || hint}
      </FieldDescription>
      {shown.length > 0 ? (
        <ul aria-label="People you know" className="flex flex-wrap gap-2">
          {shown.map((mate) => (
            <li key={mate.userId}>
              <button
                className="flex h-10 items-center gap-2 rounded-full border pr-4 pl-1 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => pick(mate)}
                type="button"
              >
                <EntityAvatar className="size-8" id={mate.userId} image={mate.image} />
                {mate.name}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
};

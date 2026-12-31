import type { Reading } from "@/lib/ai/reading";
import { fillFrom } from "@/lib/ai/reading";
import { readSentenceByRules } from "@/lib/ai/rules";
import { placeLike } from "@/lib/categories";
import { finishDraft, newDraft, usualSplit, type Draft } from "@/lib/draft";
import { formatMoney } from "@/lib/money/format";
import type { GroupSummary } from "@/lib/store/hooks";
import type { Member } from "@/lib/store/store";

/** What Quick add needs to know about a group. */
export type QuickGroup = Pick<GroupSummary, "expenses" | "group" | "me" | "members">;

const firstWord = (name: string) => name.trim().toLowerCase().split(/\s+/)[0] ?? "";

export const activeIn = ({ members }: Pick<QuickGroup, "members">) =>
  [...members.values()].filter((member) => member.leftAt === null);

const othersIn = (group: QuickGroup) => activeIn(group).filter(({ id }) => id !== group.me.id);

const NOT_A_NAME =
  /^(me|i|we|us|you|myself|everyone|everybody|every one|all|both|friends?|card|cash|upi|gpay|(the|my|our)\b.*)$/i;

/** Names that were written but belong to nobody in `people`, as they were written. */
const strangersIn = (text: string, people: Pick<Member, "name">[]) => {
  const [, sharers = ""] =
    /\b(?:with|between|among)\s+(.+?)(?=\b(?:paid|for|at|on|yesterday|today|last|split)\b|[\d₹€£$.;]|$)/i.exec(
      text,
    ) ?? [];
  const payer =
    /\bpaid by\s+(\p{L}+)/iu.exec(text)?.[1] ?? /^\s*(\p{L}+)\s+paid\b/iu.exec(text)?.[1] ?? "";
  const known = new Set(people.map(({ name }) => firstWord(name)));
  return [...sharers.split(/,|&|\+|\band\b/i), payer]
    .map((name) => name.trim())
    .filter((name, at, all) => name && all.indexOf(name) === at)
    .filter((name) => !NOT_A_NAME.test(name) && !known.has(firstWord(name)));
};

const read = (text: string, people: Pick<Member, "name">[], currency: string, today: string) =>
  readSentenceByRules({
    currency,
    kind: "sentence",
    people: people.map(({ name }) => name),
    text,
    today,
  });

/**
 * The group a sentence is about. `groups` has the last used first. What was tapped always wins, then
 * the group that is open, then the friend or the group with everyone who was named.
 */
export const pickGroup = <T extends QuickGroup>(
  groups: T[],
  text: string,
  { here, picked }: { here?: string; picked?: string },
): T | undefined => {
  const byId = (id?: string) => groups.find(({ group }) => group.id === id);
  const tapped = byId(picked);
  if (tapped) return tapped;

  const { payer, sharedBy } = read(text, groups.flatMap(othersIn), "", "2000-01-01");
  const named = new Set(
    [payer, ...(sharedBy ?? [])].flatMap((name) => (name && name !== "me" ? firstWord(name) : [])),
  );
  const written = text.toLowerCase();
  const fits = groups
    .filter((group) => {
      const names = new Set(othersIn(group).map(({ name }) => firstWord(name)));
      return [...named].every((name) => names.has(name));
    })
    .map((group) => ({
      // With two people called Sara, "Sara Khan" is the one whose full name is there.
      exact: othersIn(group).filter(
        ({ name }) => name.includes(" ") && written.includes(name.toLowerCase()),
      ).length,
      group,
    }));
  const best = fits.filter(({ exact }) => exact === Math.max(...fits.map((fit) => fit.exact)));
  const current = byId(here);
  if (named.size === 0) return current ?? groups[0];
  return (
    best.find(({ group }) => group === current)?.group ??
    (named.size === 1 ? best.find(({ group }) => group.group.direct)?.group : undefined) ??
    best[0]?.group ??
    current ??
    groups[0]
  );
};

/** A receipt that was read, with what was typed next to it on top. */
const combine = (typed: Reading, scanned: Reading | null): Reading =>
  scanned
    ? {
        currency: typed.currency ?? scanned.currency,
        date: typed.date ?? scanned.date,
        // They add up to the scanned amount, not to a typed one.
        items: typed.total ? [] : scanned.items,
        payer: typed.payer,
        sharedBy: typed.sharedBy,
        title: typed.title || scanned.title,
        total: typed.total ?? scanned.total,
      }
    : typed;

/** Turns what was typed, said or scanned into a draft for this group. The rate is left empty. */
export const quickDraft = (
  text: string,
  into: QuickGroup,
  {
    isRefund,
    scanned = null,
    today,
  }: { isRefund: boolean; scanned?: Reading | null; today: string },
): { draft: Draft; strangers: string[] } => {
  const { expenses, group, me } = into;
  const people = activeIn(into);
  const everyone = people.map(({ id }) => id);
  const newest = expenses.toSorted((a, b) => b.createdAt - a.createdAt);
  const part = fillFrom(combine(read(text, people, group.currency, today), scanned), {
    currency: group.currency,
    guess: (title) => placeLike(title, newest, group.categories),
    meId: me.id,
    people,
    today,
  });
  return {
    draft: {
      ...newDraft({ currency: group.currency, date: today, members: everyone, payer: me.id }),
      ...(group.defaultSplit ? usualSplit(group.defaultSplit, everyone) : null),
      ...part,
      kind: isRefund ? "refund" : "expense",
    },
    strangers: strangersIn(text, people),
  };
};

/** What the big button does, and says it does. */
export const quickAction = (
  draft: Draft,
  { group, me }: Pick<QuickGroup, "group" | "me">,
  isGettingRate: boolean,
) => {
  const noun = draft.kind === "refund" ? "refund" : "expense";
  const { money, problem } = finishDraft(draft, group.currency, undefined, group.categories);
  if (!money) {
    if (problem.field === "amount") return { does: "wait", label: `Add ${noun}` } as const;
    if (problem.field === "rate" && isGettingRate) {
      return { does: "wait", label: "Getting the rate…" } as const;
    }
    const label =
      problem.field === "rate"
        ? "Enter the rate"
        : draft.splitMode === "items"
          ? "Check the items"
          : "Check the split";
    return { does: "open", label } as const;
  }
  const net = (money.paid[me.id] ?? 0) - (money.owed[me.id] ?? 0);
  const amount = formatMoney(Math.abs(net), draft.currency);
  const start = draft.kind === "refund" ? "Add refund" : "Add";
  return {
    does: "add",
    label:
      net === 0
        ? `Add ${noun}`
        : `${start}, you ${net < 0 ? "owe" : draft.kind === "refund" ? "get" : "lend"} ${amount}`,
    money,
  } as const;
};

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** "Sara paid, for you and Sara". */
export const describeDraft = (draft: Draft, into: QuickGroup) => {
  const people = activeIn(into);
  const nameOf = (id: string) => (id === into.me.id ? "you" : (into.members.get(id)?.name ?? ""));
  const payer = draft.payer === into.me.id ? "You" : nameOf(draft.payer ?? "");
  const did = `${payer} ${draft.kind === "refund" ? "got it back" : "paid"}`;
  if (draft.splitMode !== "equal") {
    return `${did}, ${draft.splitMode === "items" ? "split by item" : "with the usual split"}`;
  }
  const included = new Set(draft.included);
  const isEveryone = people.length > 2 && people.every(({ id }) => included.has(id));
  const names = draft.included
    .toSorted((a, b) => Number(b === into.me.id) - Number(a === into.me.id))
    .map(nameOf);
  return `${did}, for ${isEveryone ? "everyone" : list.format(names)}`;
};

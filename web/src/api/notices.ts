import type { ExpenseRow, GroupRow, MemberRow } from "@/db/schema";
import { formatMoney } from "@/lib/money/format";
import { netOf } from "@/lib/money/split";

/** What a notification says, and what opens when it is tapped. */
export interface Notice {
  body: string;
  /** A newer notification with the same tag takes the place of the older one. */
  tag: string;
  title: string;
  url: string;
}

/** Something that happened in a group and that someone else may want to hear about. */
export type News =
  | { row: ExpenseRow; what: "added" | "changed" | "deleted" | "restored" }
  | { row: ExpenseRow; text: string; what: "commented" }
  | { userId: string; what: "invited" };

type ExpenseNews = Extract<News, { row: ExpenseRow }>;

const sentence = (item: ExpenseNews, memberId: string, who: string | null, currency: string) => {
  const { row, what } = item;
  if (what === "commented") {
    return `${who} on ${row.kind === "payment" ? "a payment" : `“${row.title}”`}: ${item.text}`;
  }
  const net = netOf(row)[memberId] ?? 0;
  const money = formatMoney(Math.abs(net), currency);
  if (row.kind === "payment") {
    const total = formatMoney(row.amount, row.currency);
    if (what !== "added") return `${who} ${what} a payment of ${total}.`;
    return net < 0
      ? `${who} recorded that you got ${total}.`
      : `${who} recorded that you paid ${total}.`;
  }
  const isRefund = row.kind === "refund";
  const did = who
    ? `${who} ${what} ${isRefund ? "the refund " : ""}“${row.title}”.`
    : `“${row.title}” was added.`;
  if (what === "deleted" || net === 0) return did;
  if (isRefund) return `${did} You ${net > 0 ? `get ${money} back` : `owe ${money}`}.`;
  return `${did} You ${net > 0 ? "lent" : "owe"} ${money}.`;
};

/** Whoever added it or talks along hears about comments too, even without a share in it. */
const concerns = ({ row, what }: ExpenseNews, memberId: string, userId: string) =>
  memberId in row.paid ||
  memberId in row.owed ||
  (what === "commented" &&
    (row.createdBy === userId || row.comments.some((comment) => comment.userId === userId)));

/** One notification for each person who is part of what happened, never for whoever did it. */
export const noticesOf = ({
  actor,
  budget = null,
  group,
  members,
  news,
}: {
  /** Null when the app did it by itself. */
  actor: { id: string; name: string } | null;
  /** From `budgetNews`. It concerns everyone in the group. */
  budget?: string | null;
  group: Pick<GroupRow, "currency" | "direct" | "id" | "name">;
  members: Pick<MemberRow, "id" | "leftAt" | "muted" | "userId">[];
  news: News[];
}) => {
  const notices = new Map<string, Notice>();
  const who = actor?.name ?? null;
  // A tab between two people has no name worth showing: each of them calls it after the other.
  const title = group.direct ? (who ?? "Billicious") : group.name;

  for (const item of news) {
    if (item.what === "invited") {
      notices.set(item.userId, {
        body: "Open Billicious to answer.",
        tag: group.id,
        title: group.direct
          ? `${who} wants to share a tab with you`
          : `${who} invites you to ${group.name}`,
        url: "/",
      });
    }
  }
  const expenses = news.filter((item) => item.what !== "invited");
  for (const { id, leftAt, muted, userId } of members) {
    if (!userId || leftAt !== null || muted || userId === actor?.id) continue;
    const mine = expenses.filter((item) => concerns(item, id, userId));
    const [first, ...rest] = mine;
    if (!first) {
      if (budget) {
        notices.set(userId, {
          body: budget,
          tag: group.id,
          title,
          url: `/groups/${group.id}/stats`,
        });
      }
      continue;
    }
    const isAlone = rest.length === 0;
    const body = isAlone
      ? sentence(first, id, who, group.currency)
      : `${who ?? "Billicious"} made ${mine.length} changes you’re part of.`;
    notices.set(userId, {
      body: budget ? `${body} ${budget}` : body,
      tag: group.id,
      title,
      url:
        isAlone && first.what !== "deleted"
          ? `/groups/${group.id}/expenses/${first.row.id}`
          : `/groups/${group.id}`,
    });
  }
  return notices;
};

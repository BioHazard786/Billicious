import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

import type { Budget } from "@/lib/budget";
import type { OwnCategory } from "@/lib/categories";
import type { Amounts, Item } from "@/lib/money/split";
import { user } from "@/db/auth-schema";

export const SPLIT_MODES = ["equal", "exact", "percent", "shares", "items"] as const;
export const FREQUENCIES = ["weekly", "monthly", "yearly"] as const;

/** How a group usually splits. `weights` as in an expense, or one for each who shares equally. */
export interface DefaultSplit {
  mode: "equal" | "percent" | "shares";
  weights: Amounts;
}

export const group = sqliteTable("group", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  currency: text("currency").notNull(),
  /** Settle up with the fewest payments, rather than exactly who paid for whom. */
  simplify: integer("simplify", { mode: "boolean" }).notNull(),
  /** Just two people, listed under Friends. */
  direct: integer("direct", { mode: "boolean" }).notNull(),
  ownerId: text("owner_id")
    .notNull()
    .references(() => user.id),
  inviteToken: text("invite_token").notNull().unique(),
  /** Opens a page where anyone can look, without an account. Null while that is off. */
  viewToken: text("view_token").unique(),
  defaultSplit: text("default_split", { mode: "json" }).$type<DefaultSplit>(),
  budget: text("budget", { mode: "json" }).$type<Budget>(),
  /** The ones this group made. Removing one hides it, because expenses still name it. */
  categories: text("categories", { mode: "json" }).$type<OwnCategory[]>().notNull().default([]),
  /** Goes up by one with every write to the group. NOT NULL is what makes `lockGroup` work. */
  seq: integer("seq").notNull(),
  createdAt: integer("created_at").notNull(),
  deletedAt: integer("deleted_at"),
});

export const member = sqliteTable(
  "member",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => group.id),
    name: text("name").notNull(),
    /** Empty until the person claims their place through the invite link. */
    userId: text("user_id").references(() => user.id),
    leftAt: integer("left_at"),
    /** Who was asked to take this place. Emptied when they do, kept when they decline. */
    invitedUserId: text("invited_user_id").references(() => user.id),
    invitedBy: text("invited_by").references(() => user.id),
    declinedAt: integer("declined_at"),
    /** Wants no notifications from this group. Nobody else is told. */
    muted: integer("muted", { mode: "boolean" }).notNull().default(false),
  },
  (table) => [
    index("member_group_idx").on(table.groupId),
    index("member_invited_idx").on(table.invitedUserId),
    index("member_invited_by_idx").on(table.invitedBy),
    uniqueIndex("member_user_group_idx").on(table.userId, table.groupId),
  ],
);

export interface Comment {
  at: number;
  id: string;
  text: string;
  userId: string;
}

const moneyColumns = {
  /** A refund has its sides swapped, see `swapRefund`. */
  kind: text("kind", { enum: ["expense", "payment", "refund"] }).notNull(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  /** The second level. Empty when only the main one was picked, null from before there were two. */
  sub: text("sub"),
  notes: text("notes").notNull(),
  currency: text("currency").notNull(),
  /** Whole minor units of `currency`. */
  amount: integer("amount").notNull(),
  /** The same total in the group's currency, fixed when the expense is saved. */
  groupAmount: integer("group_amount").notNull(),
  splitMode: text("split_mode", { enum: SPLIT_MODES }).notNull(),
  paid: text("paid", { mode: "json" }).$type<Amounts>().notNull(),
  owed: text("owed", { mode: "json" }).$type<Amounts>().notNull(),
  /** What was typed in for percent and shares, so the editor can show it again. */
  weights: text("weights", { mode: "json" }).$type<Amounts>(),
  items: text("items", { mode: "json" }).$type<Item[]>(),
};

const historyColumns = {
  createdBy: text("created_by").notNull(),
  updatedBy: text("updated_by").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  /** The change that last wrote this row. An edit names the one it was based on. */
  lastOpId: text("last_op_id").notNull(),
  deletedAt: integer("deleted_at"),
};

export const expense = sqliteTable(
  "expense",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => group.id),
    /** A calendar day, yyyy-mm-dd, the same in every time zone. */
    date: text("date").notNull(),
    /** The group's `seq` when this was last written, so a device can ask for what is newer. */
    seq: integer("seq").notNull(),
    /** Oldest first. Writing one leaves `lastOpId` alone, so it never gets in the way of an edit. */
    /** The receipt, by the ID its file has. Like a comment, it leaves `lastOpId` alone. */
    photo: text("photo"),
    comments: text("comments", { mode: "json" }).$type<Comment[]>().notNull().default([]),
    ...moneyColumns,
    ...historyColumns,
  },
  (table) => [index("expense_group_seq_idx").on(table.groupId, table.seq)],
);

export const recurring = sqliteTable(
  "recurring",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => group.id),
    frequency: text("frequency", { enum: FREQUENCIES }).notNull(),
    /** Every later date is counted from here, so the 31st returns after February. */
    startDate: text("start_date").notNull(),
    nextDate: text("next_date").notNull(),
    ...moneyColumns,
    ...historyColumns,
  },
  (table) => [
    index("recurring_group_idx").on(table.groupId),
    index("recurring_next_idx").on(table.nextDate),
  ],
);

/** What an expense was before each edit, deletion and return. A new one adds nothing here. */
export const revision = sqliteTable(
  "revision",
  {
    expenseId: text("expense_id")
      .notNull()
      .references(() => expense.id),
    /** The `seq` the expense had then. */
    seq: integer("seq").notNull(),
    data: text("data", { mode: "json" }).$type<Version>().notNull(),
  },
  (table) => [primaryKey({ columns: [table.expenseId, table.seq] })],
);

/** One day of exchange rates: how much of each currency one euro buys. */
export const rate = sqliteTable("rate", {
  date: text("date").primaryKey(),
  rates: text("rates", { mode: "json" }).$type<Record<string, number>>().notNull(),
  fetchedAt: integer("fetched_at").notNull(),
});

/** Cloud AI calls. The row with an empty user counts the whole deployment. */
export const aiUsage = sqliteTable(
  "ai_usage",
  {
    userId: text("user_id").notNull(),
    day: text("day").notNull(),
    count: integer("count").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.day] })],
);

export type GroupRow = typeof group.$inferSelect;
export type MemberRow = typeof member.$inferSelect;
export type ExpenseRow = typeof expense.$inferSelect;
/** An expense as it was at some point. Comments and its photo aren’t part of that. */
export type Version = Omit<ExpenseRow, "comments" | "photo">;
export type RecurringRow = typeof recurring.$inferSelect;

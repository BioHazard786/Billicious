import { z } from "zod";

import { FREQUENCIES, SPLIT_MODES } from "@/db/schema";

import { BUDGET_PERIODS } from "@/lib/budget";

/** The JSON contract of `POST /api/v1/ops`. The Android app sends the same shapes. */

const MAX_AMOUNT = 1e13;
export const MAX_COMMENT = 500;
const id = z.uuid();
/** Made by Better Auth, so not a UUID. */
const userId = z.string().min(1).max(64);
const name = z.string().trim().min(1).max(80);
const currency = z.string().regex(/^[A-Z]{3}$/);
const units = z.int().min(0).max(MAX_AMOUNT);
const amounts = z.record(id, units);
/** A repeating expense adds its date to the rule's id, so it can only ever be added once. */
const expenseId = z
  .string()
  .regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(:\d{4}-\d\d-\d\d)?$/);

export const MAX_CATEGORY_NAME = 40;
const categoryId = z.string().regex(/^own-[a-z0-9]{12}$/);

const money = z.object({
  amount: units.min(1),
  category: z.string().min(1).max(30),
  currency,
  groupAmount: units.min(1),
  items: z
    .array(z.object({ amount: units, members: z.array(id).max(50), name: z.string().max(120) }))
    .max(100)
    .nullable(),
  kind: z.enum(["expense", "payment", "refund"]),
  notes: z.string().max(1000),
  owed: amounts,
  paid: amounts,
  splitMode: z.enum(SPLIT_MODES),
  /** The subcategory, or empty for none. Left out by versions that don't know them. */
  sub: z.string().max(30).nullish(),
  title: z.string().trim().min(1).max(120),
  weights: amounts.nullable(),
});

/** The `lastOpId` this change was made on top of, or null for something new. */
const base = z.string().max(80).nullable();

const expenseData = money.extend({ date: z.iso.date() });
const recurringData = money.extend({
  frequency: z.enum(FREQUENCIES),
  nextDate: z.iso.date(),
  startDate: z.iso.date(),
});

const op = z.discriminatedUnion("type", [
  z.object({
    currency,
    direct: z.boolean(),
    memberId: id,
    name,
    type: z.literal("group.create"),
  }),
  z.object({
    budget: z
      .object({ amount: units.min(1), period: z.enum(BUDGET_PERIODS) })
      .nullable()
      .optional(),
    /** How new expenses start out. Null goes back to equal between everyone. */
    defaultSplit: z
      .object({ mode: z.enum(["equal", "percent", "shares"]), weights: amounts })
      .nullable()
      .optional(),
    name: name.optional(),
    simplify: z.boolean().optional(),
    type: z.literal("group.update"),
  }),
  /** Adds a category to the group, or changes one it made. Every member may. */
  z.object({
    color: z.string().regex(/^#[0-9a-f]{6}$/),
    /** A name in `categories.svg`, but never a company's logo. */
    icon: z.string().regex(/^(?!brand-|.*-logo$)[a-z][a-z0-9-]{1,39}$/),
    id: categoryId,
    name: z.string().trim().min(1).max(MAX_CATEGORY_NAME),
    /** The main category it is part of, or null for a new main one. Never changes afterwards. */
    parent: z.string().min(1).max(30).nullable(),
    type: z.literal("category.put"),
  }),
  /** Takes it out of the picker. Expenses keep it. */
  z.object({ id: categoryId, type: z.literal("category.remove") }),
  z.object({ type: z.literal("group.delete") }),
  z.object({ type: z.literal("group.resetInvite") }),
  /** Makes the link that lets anyone look, or stops it for good. */
  z.object({ on: z.boolean(), type: z.literal("group.view") }),
  /** `invite` asks this person to take the new place. */
  z.object({ id, invite: userId.optional(), name, type: z.literal("member.add") }),
  /** Asks someone to take a place that is already there. Null takes the question back. */
  z.object({ id, type: z.literal("member.invite"), userId: userId.nullable() }),
  z.object({ id, name, type: z.literal("member.update") }),
  z.object({ id, type: z.literal("member.remove") }),
  /** Stops this person's own notifications from the group, apart from reminders to pay. */
  z.object({ muted: z.boolean(), type: z.literal("group.mute") }),
  z.object({ base, data: expenseData, id: expenseId, type: z.literal("expense.put") }),
  z.object({ base, id: expenseId, type: z.literal("expense.delete") }),
  /** Brings back one that was deleted, as it was. */
  z.object({ base, id: expenseId, type: z.literal("expense.restore") }),
  /** Names the photo of its receipt, which is then sent on its own. Null takes it away for good. */
  z.object({ id: expenseId, photo: id.nullable(), type: z.literal("expense.photo") }),
  z.object({
    expenseId,
    id,
    text: z.string().trim().min(1).max(MAX_COMMENT),
    type: z.literal("comment.add"),
  }),
  /** Only your own. */
  z.object({ expenseId, id, type: z.literal("comment.delete") }),
  z.object({ base, data: recurringData, id, type: z.literal("recurring.put") }),
  z.object({ base, id, type: z.literal("recurring.delete") }),
]);

export const MAX_OPS = 25;

export const opsRequest = z.object({
  groupId: id,
  /** Made once per change and kept across retries. */
  key: id,
  ops: z.array(op).min(1).max(MAX_OPS),
});

export const syncRequest = z.object({
  /** Group id to the last `seq` this device has. */
  cursors: z.record(id, z.int().min(0)),
});

export type Op = z.infer<typeof op>;
export type OpsRequest = z.infer<typeof opsRequest>;
export type MoneyData = z.infer<typeof money>;
export type ExpenseData = z.infer<typeof expenseData>;
export type RecurringData = z.infer<typeof recurringData>;

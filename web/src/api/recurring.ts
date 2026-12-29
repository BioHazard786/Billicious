import { and, asc, eq, inArray, isNull, lte } from "drizzle-orm";

import { db } from "@/db";
import { expense, group, member, recurring } from "@/db/schema";
import { nextOccurrence, today } from "@/lib/dates";

import { pingUsers } from "./hub";
import { lockGroup, runBatch, withRetry } from "./lock";

/** Each rule takes about three of the 50 queries a free Worker may make per run. */
const RULES_PER_RUN = 12;

const addOne = (ruleId: string, day: string) =>
  withRetry(async () => {
    const [found] = await db
      .select({ group, rule: recurring })
      .from(recurring)
      .innerJoin(group, eq(group.id, recurring.groupId))
      .where(and(eq(recurring.id, ruleId), isNull(recurring.deletedAt), isNull(group.deletedAt)));
    if (!found || found.rule.nextDate > day) return null;
    const { frequency, id, nextDate, startDate, ...template } = found.rule;
    const seq = found.group.seq + 1;
    const now = Date.now();
    await runBatch(
      lockGroup(found.group.id, found.group.seq),
      // The id is the rule and the date, so running twice cannot add it twice.
      db
        .insert(expense)
        .values({
          ...template,
          createdAt: now,
          date: nextDate,
          id: `${id}:${nextDate}`,
          lastOpId: `${id}:${nextDate}`,
          seq,
          updatedAt: now,
        })
        .onConflictDoNothing(),
      db
        .update(recurring)
        .set({ nextDate: nextOccurrence(startDate, frequency, nextDate), seq })
        .where(eq(recurring.id, id)),
    );
    return found.group.id;
  });

/** Adds every repeating expense that is due, one date per rule each run. */
export const addDueExpenses = async () => {
  const day = today();
  const due = await db
    .select({ id: recurring.id })
    .from(recurring)
    .innerJoin(group, eq(group.id, recurring.groupId))
    .where(and(lte(recurring.nextDate, day), isNull(recurring.deletedAt), isNull(group.deletedAt)))
    .orderBy(asc(recurring.nextDate))
    .limit(RULES_PER_RUN);
  const groupIds: string[] = [];
  for (const { id } of due) {
    try {
      const groupId = await addOne(id, day);
      if (groupId) groupIds.push(groupId);
    } catch (error) {
      // One broken rule must not hold up everyone else's.
      console.error("Repeating expense failed", id, error);
    }
  }
  if (groupIds.length === 0) return;
  const people = await db
    .selectDistinct({ userId: member.userId })
    .from(member)
    .where(and(isNull(member.leftAt), inArray(member.groupId, groupIds)));
  pingUsers(people.map((person) => person.userId));
};

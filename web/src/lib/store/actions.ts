import type { ExpenseData, Op, RecurringData } from "@/lib/ops";

import type { Rejected } from "@/lib/store/rejected";
import { api } from "@/lib/api";
import { putOwn, type OwnCategory } from "@/lib/categories";
import { paymentData } from "@/lib/draft";
import { keepUntilSent } from "@/lib/photos";

import { paymentsFor, type FriendTotal } from "@/lib/store/friends";
import type { Expense, Group, Member, Recurring, Store } from "@/lib/store/store";

const history = (store: Store, key: string) => {
  const now = Date.now();
  return {
    createdAt: now,
    createdBy: store.user.id,
    deletedAt: null,
    lastOpId: key,
    updatedAt: now,
    updatedBy: store.user.id,
  };
};

/** Someone to add: just a name, or a person on Billicious, who is then asked to join. */
export interface NewPerson {
  image?: string | null;
  name: string;
  userId?: string;
}

const newPlace = (store: Store, groupId: string, id: string, person: NewPerson): Member => ({
  declinedAt: null,
  groupId,
  id,
  image: null,
  invitedBy: person.userId ? store.user.id : null,
  invitedUserId: person.userId ?? null,
  leftAt: null,
  muted: false,
  name: person.name,
  upiId: null,
  userId: null,
});

export const createGroup = async (
  store: Store,
  {
    currency,
    direct,
    name,
    people,
  }: {
    currency: string;
    direct: boolean;
    name: string;
    people: NewPerson[];
  },
) => {
  const id = crypto.randomUUID();
  const memberId = crypto.randomUUID();
  const others = people.map((person) => ({ id: crypto.randomUUID(), person }));
  const ops: Op[] = [
    { currency, direct, memberId, name, type: "group.create" },
    ...others.map(({ id: placeId, person }): Op => ({
      id: placeId,
      invite: person.userId,
      name: person.name,
      type: "member.add",
    })),
  ];
  await store.change(id, ops, () => {
    store.groups.insert({
      budget: null,
      categories: [],
      createdAt: Date.now(),
      currency,
      defaultSplit: null,
      deletedAt: null,
      direct,
      id,
      // Made by the server, so there is nothing to share until it has seen the group.
      inviteToken: "",
      name,
      ownerId: store.user.id,
      seq: 0,
      simplify: true,
      viewToken: null,
    });
    store.members.insert([
      {
        ...newPlace(store, id, memberId, { name: store.user.name }),
        image: store.me.toArray[0]?.image ?? null,
        userId: store.user.id,
      },
      ...others.map(({ id: placeId, person }) => newPlace(store, id, placeId, person)),
    ]);
  });
  return id;
};

export const updateGroup = (
  store: Store,
  id: string,
  change: Partial<Pick<Group, "budget" | "defaultSplit" | "name" | "simplify">>,
) =>
  store.change(id, [{ ...change, type: "group.update" }], () =>
    store.groups.update(id, (draft) => void Object.assign(draft, change)),
  );

/** Adds a category to a group, or changes one it made. Ask `putOwn` first whether that works. */
export const saveCategory = (store: Store, group: Group, category: Omit<OwnCategory, "hidden">) =>
  store.change(group.id, [{ ...category, type: "category.put" }], () =>
    store.groups.update(group.id, (draft) => {
      [draft.categories] = putOwn(group.categories, category);
    }),
  );

/** Only takes it out of the picker, because expenses may have it. */
export const removeCategory = (store: Store, groupId: string, id: string) =>
  store.change(groupId, [{ id, type: "category.remove" }], () =>
    store.groups.update(groupId, (draft) => {
      for (const one of draft.categories) if (one.id === id) one.hidden = true;
    }),
  );

/** Stops this person's notifications from a group. `memberId` is their own place in it. */
export const muteGroup = (store: Store, groupId: string, memberId: string, muted: boolean) =>
  store.change(groupId, [{ muted, type: "group.mute" }], () =>
    store.members.update(memberId, (draft) => {
      draft.muted = muted;
    }),
  );

const askFor = (store: Store, placeId: string, userId: string | null) =>
  store.members.update(placeId, (draft) => {
    draft.declinedAt = null;
    draft.invitedBy = userId ? store.user.id : null;
    draft.invitedUserId = userId;
  });

export const addMember = async (store: Store, groupId: string, person: NewPerson) => {
  const id = crypto.randomUUID();
  const { name, userId: invite } = person;
  await store.change(groupId, [{ id, invite, name, type: "member.add" }], () => {
    // The server gives someone who was here before their old place back.
    const former = store.members.toArray.find(
      (member) => invite && member.groupId === groupId && member.userId === invite,
    );
    if (former && invite) askFor(store, former.id, invite);
    else store.members.insert(newPlace(store, groupId, id, person));
  });
  return id;
};

/** Asks someone to take a place that is already there, or takes the question back with null. */
export const inviteTo = (store: Store, groupId: string, id: string, userId: string | null) =>
  store.change(groupId, [{ id, type: "member.invite", userId }], () => askFor(store, id, userId));

/** Says yes or no to someone else's invite. Needs a connection, because the group isn't here yet. */
export const answerInvite = async (store: Store, placeId: string, accept: boolean) => {
  await api("POST", `invitations/${placeId}`, { accept });
  await store.pull();
};

export const renameMember = (store: Store, groupId: string, id: string, name: string) =>
  store.change(groupId, [{ id, name, type: "member.update" }], () =>
    store.members.update(id, (draft) => {
      draft.name = name;
    }),
  );

const putExpense = (
  store: Store,
  { data, groupId, id }: { data: ExpenseData; groupId: string; id: string },
  key: string,
) => {
  const stamp = history(store, key);
  if (store.expenses.has(id)) {
    const { createdAt: _, createdBy: __, ...touched } = stamp;
    store.expenses.update(id, (draft) => void Object.assign(draft, data, touched));
  } else {
    store.expenses.insert({
      ...data,
      ...stamp,
      comments: [],
      groupId,
      id,
      photo: null,
      seq: 0,
      sub: data.sub ?? null,
    });
  }
};

const putRule = (
  store: Store,
  { data, groupId, id }: { data: RecurringData; groupId: string; id: string },
  key: string,
) => {
  const stamp = history(store, key);
  if (store.recurring.has(id)) {
    const { createdAt: _, createdBy: __, ...touched } = stamp;
    store.recurring.update(id, (draft) => void Object.assign(draft, data, touched));
  } else {
    store.recurring.insert({ ...data, ...stamp, groupId, id, sub: data.sub ?? null });
  }
};

const showPhoto = (store: Store, id: string, photo: string | null) =>
  store.expenses.update(id, (draft) => {
    draft.photo = photo;
  });

/** Adds the photo of a receipt, or takes it away with null. The photo itself follows by itself. */
export const setPhoto = async (store: Store, { groupId, id }: Expense, file: Blob | null) => {
  const photo = file && crypto.randomUUID();
  if (file && photo) await keepUntilSent(groupId, photo, file);
  await store.change(groupId, [{ id, photo, type: "expense.photo" }], () =>
    showPhoto(store, id, photo),
  );
};

/** Saves an expense, and the rule that repeats it when there is one. */
export const saveExpense = async (
  store: Store,
  groupId: string,
  data: ExpenseData,
  options: {
    before?: Expense;
    /** The receipt, to keep with it. */
    photo?: Blob;
    repeat?: Pick<RecurringData, "frequency" | "nextDate">;
  } = {},
) => {
  const id = options.before?.id ?? crypto.randomUUID();
  const ops: Op[] = [{ base: options.before?.lastOpId ?? null, data, id, type: "expense.put" }];
  const { date, ...money } = data;
  const rule = options.repeat && {
    data: { ...money, ...options.repeat, startDate: date },
    groupId,
    id: crypto.randomUUID(),
  };
  if (rule) ops.push({ base: null, data: rule.data, id: rule.id, type: "recurring.put" });
  const photo = options.photo && crypto.randomUUID();
  if (options.photo && photo) {
    await keepUntilSent(groupId, photo, options.photo);
    ops.push({ id, photo, type: "expense.photo" });
  }
  await store.change(groupId, ops, (key) => {
    putExpense(store, { data, groupId, id }, key);
    if (photo) showPhoto(store, id, photo);
    if (rule) putRule(store, rule, key);
  });
  return id;
};

/** Many at once, for imports. Rows that are already there stay as they are. */
export const addExpenses = (
  store: Store,
  groupId: string,
  rows: { data: ExpenseData; id: string }[],
) =>
  store.change(
    groupId,
    rows.map(({ data, id }) => ({ base: null, data, id, type: "expense.put" })),
    (key) => {
      for (const row of rows) {
        if (!store.expenses.has(row.id)) putExpense(store, { ...row, groupId }, key);
      }
    },
  );

export const deleteExpense = (store: Store, { groupId, id, lastOpId }: Expense) =>
  store.change(groupId, [{ base: lastOpId, id, type: "expense.delete" }], () =>
    store.expenses.delete(id),
  );

/** Brings back an expense as it was. Needs a connection, because it is no longer on this device. */
export const restoreExpense = (
  store: Store,
  { groupId, id, lastOpId }: Pick<Expense, "groupId" | "id" | "lastOpId">,
) => store.changeNow(groupId, [{ base: lastOpId, id, type: "expense.restore" }]);

export const addComment = (store: Store, { groupId, id: expenseId }: Expense, text: string) => {
  const id = crypto.randomUUID();
  return store.change(groupId, [{ expenseId, id, text, type: "comment.add" }], () =>
    store.expenses.update(expenseId, (draft) => {
      draft.comments = [...draft.comments, { at: Date.now(), id, text, userId: store.user.id }];
    }),
  );
};

export const deleteComment = (
  store: Store,
  { groupId, id: expenseId }: Expense,
  commentId: string,
) =>
  store.change(groupId, [{ expenseId, id: commentId, type: "comment.delete" }], () =>
    store.expenses.update(expenseId, (draft) => {
      draft.comments = draft.comments.filter(({ id }) => id !== commentId);
    }),
  );

export const saveRule = (store: Store, before: Recurring, data: RecurringData) =>
  store.change(
    before.groupId,
    [{ base: before.lastOpId, data, id: before.id, type: "recurring.put" }],
    (key) => putRule(store, { data, groupId: before.groupId, id: before.id }, key),
  );

export const deleteRule = (store: Store, { groupId, id, lastOpId }: Recurring) =>
  store.change(groupId, [{ base: lastOpId, id, type: "recurring.delete" }], () =>
    store.recurring.delete(id),
  );

/** Evens out every group you share with someone, all in one currency. */
export const settleFriend = async (store: Store, total: FriendTotal, date: string) => {
  // Nobody in one group should learn about another, so the note names none.
  const notes = total.open.length > 1 ? "Settled across several groups at once" : "";
  for (const { groupId, ...payment } of paymentsFor(total)) {
    // oxlint-disable-next-line no-await-in-loop -- in order, so a failure leaves the rest open
    await saveExpense(store, groupId, paymentData({ ...payment, date, notes }));
  }
};

/** Sends a refused change again, on top of whatever is there now. */
export const reapply = async (store: Store, { groupId, key, ops }: Rejected) => {
  const current = (op: Op) =>
    op.type.startsWith("expense.") && "id" in op
      ? store.expenses.get(op.id)
      : op.type.startsWith("recurring.") && "id" in op
        ? store.recurring.get(op.id)
        : undefined;
  const again = ops.flatMap((op): Op[] => {
    if (!("base" in op)) return [op];
    const row = current(op);
    // Deleted meanwhile: an edit comes back as a new one, and there is nothing left to delete.
    if (!row) {
      return "data" in op ? [{ ...op, base: null, id: crypto.randomUUID() } as Op] : [];
    }
    return [{ ...op, base: row.lastOpId }];
  });
  if (again.length > 0) {
    await store.change(groupId, again, (newKey) => {
      for (const op of again) {
        if (op.type === "expense.put") putExpense(store, { ...op, groupId }, newKey);
        else if (op.type === "recurring.put") putRule(store, { ...op, groupId }, newKey);
        else if (op.type === "expense.delete") store.expenses.delete(op.id);
        else if (op.type === "recurring.delete") store.recurring.delete(op.id);
      }
    });
  }
  store.rejected.remove(key);
};

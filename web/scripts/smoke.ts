/**
 * Checks the API end to end with real accounts. Start `bun run dev`, then `bun run smoke`.
 * It leaves test accounts behind, so it only runs against this computer.
 */
import { strict as assert } from "node:assert";

import type { SyncResponse } from "@/api/sync";
import { addDays, today } from "@/lib/dates";
import type { ExpenseData, Op, RecurringData } from "@/lib/ops";

const BASE = process.env.BASE ?? "http://localhost:3000";
// The server counts days in UTC. Without this, the check on repeating expenses fails after midnight in India.
process.env.TZ = "UTC";
const run = Date.now();

const usernameOf = (name: string) => `${name}_${run.toString(36)}`.toLowerCase();

/** A new session, as one more device would get. */
const enter = async (how: "sign-in" | "sign-up", person: object, device = "") => {
  const response = await fetch(`${BASE}/api/auth/${how}/email`, {
    body: JSON.stringify({ password: "correct horse 9", ...person }),
    headers: { "Content-Type": "application/json", Origin: BASE, "User-Agent": device },
    method: "POST",
  });
  // The bearer token is what the Android app will use.
  const token = response.headers.get("set-auth-token");
  assert.ok(token, `${how} failed: ${response.status} ${await response.text()}`);
  const headers = { Authorization: `Bearer ${token}` };

  const call = async (method: string, path: string, body?: unknown) => {
    const answer = await fetch(`${BASE}/api/v1/${path}`, {
      body: body === undefined ? undefined : JSON.stringify(body),
      headers,
      method,
    });
    // eslint-disable-next-line typescript/no-explicit-any -- each check knows its own answer
    return { body: (await answer.json()) as any, status: answer.status };
  };
  return {
    call,
    headers,
    ops: (groupId: string, ops: Op[], key: string = crypto.randomUUID()) =>
      call("POST", "ops", { groupId, key, ops }),
    sync: async (cursors = {}): Promise<SyncResponse> =>
      (await call("POST", "sync", { cursors })).body,
  };
};

const emailOf = (name: string) => `${name}.${run}@example.com`;
const signUp = (name: string) =>
  enter("sign-up", { email: emailOf(name), name, username: usernameOf(name) });

const check = async (name: string, test: () => Promise<void>) => {
  try {
    await test();
    console.log(`✓ ${name}`);
  } catch (error) {
    process.exitCode = 1;
    console.error(`✗ ${name}\n`, error);
  }
};

const ali = await signUp("Ali");
const sara = await signUp("Sara");
const outsider = await signUp("Outsider");

const groupId = crypto.randomUUID();
const aliId = crypto.randomUUID();
const placeId = crypto.randomUUID();

const dinner = (title: string, extra: Partial<ExpenseData> = {}): ExpenseData => ({
  amount: 1001,
  category: "food",
  currency: "INR",
  date: today(),
  groupAmount: 1001,
  items: null,
  kind: "expense",
  notes: "",
  owed: { [aliId]: 501, [placeId]: 500 },
  paid: { [aliId]: 1001 },
  splitMode: "equal",
  title,
  weights: null,
  ...extra,
});

const create: Op[] = [
  { currency: "INR", direct: false, memberId: aliId, name: "Goa", type: "group.create" },
  { id: placeId, name: "Sara (guest)", type: "member.add" },
];

await check("creating a group twice with one key makes one group", async () => {
  const key = crypto.randomUUID();
  assert.equal((await ali.ops(groupId, create, key)).status, 200);
  assert.equal((await ali.ops(groupId, create, key)).status, 200);
  const { groups, members } = await ali.sync();
  assert.equal(groups.length, 1);
  assert.deepEqual(members.map((person) => person.name).toSorted(), ["Ali", "Sara (guest)"]);
});

const firstId = crypto.randomUUID();
const firstKey = crypto.randomUUID();
const addFirst: Op = { base: null, data: dinner("Dinner"), id: firstId, type: "expense.put" };

await check("a retried expense is added once", async () => {
  assert.equal((await ali.ops(groupId, [addFirst], firstKey)).status, 200);
  assert.equal((await ali.ops(groupId, [addFirst], firstKey)).status, 200);
  const { expenses } = await ali.sync();
  assert.equal(expenses.length, 1);
  assert.deepEqual(expenses[0]?.owed, { [aliId]: 501, [placeId]: 500 });
});

await check("an outsider cannot read, write or take over ids", async () => {
  assert.equal((await outsider.sync()).groups.length, 0);
  assert.equal((await outsider.sync({ [groupId]: 0 })).expenses.length, 0);
  assert.equal((await outsider.ops(groupId, [addFirst])).status, 404);
  assert.equal((await outsider.ops(groupId, create)).status, 404);
  const own = crypto.randomUUID();
  const member = crypto.randomUUID();
  const mine: Op = { ...create[0]!, memberId: member } as Op;
  assert.equal((await outsider.ops(own, [mine])).status, 200);
  const steal: Op = { base: firstKey, id: firstId, type: "expense.delete" };
  assert.equal((await outsider.ops(own, [steal])).status, 404);
  assert.equal((await fetch(`${BASE}/api/v1/sync`, { body: "{}", method: "POST" })).status, 401);
});

await check("wrong sums and strangers in a split are refused", async () => {
  const put = (data: ExpenseData) =>
    ali.ops(groupId, [{ base: null, data, id: crypto.randomUUID(), type: "expense.put" }]);
  assert.equal((await put(dinner("Off by one", { owed: { [aliId]: 1000 } }))).status, 422);
  assert.equal((await put(dinner("Who?", { paid: { [crypto.randomUUID()]: 1001 } }))).status, 422);
  assert.equal((await put(dinner("Fake rate", { groupAmount: 5 }))).status, 422);
  assert.equal((await put(dinner("Decimal", { amount: 10.5 }))).status, 422);
});

await check("one bad change in a request undoes the others", async () => {
  const { status } = await ali.ops(groupId, [
    { base: null, data: dinner("Good"), id: crypto.randomUUID(), type: "expense.put" },
    {
      base: null,
      data: dinner("Bad", { amount: 1 }),
      id: crypto.randomUUID(),
      type: "expense.put",
    },
  ]);
  assert.equal(status, 422);
  assert.equal((await ali.sync()).expenses.length, 1);
});

const token = (await ali.sync()).groups[0]!.inviteToken;

await check("a place is claimed by link, once, and the other person hears about it", async () => {
  const invite = await sara.call("GET", `invites/${token}`);
  assert.deepEqual(invite.body.places, [{ id: placeId, name: "Sara (guest)" }]);

  const socket = new WebSocket(`${BASE.replace("http", "ws")}/api/v1/live`, {
    headers: ali.headers,
  } as never);
  const heard = new Promise((resolve, reject) => {
    socket.onmessage = (event) => resolve(event.data);
    socket.onerror = reject;
    setTimeout(() => reject(new Error("No live message in 5 s")), 5000);
  });
  await new Promise((resolve) => (socket.onopen = resolve));
  assert.equal((await sara.call("POST", `invites/${token}`, { memberId: placeId })).status, 200);
  assert.equal(await heard, "sync");
  socket.close();

  assert.equal(
    (await outsider.call("POST", `invites/${token}`, { memberId: placeId })).status,
    409,
  );
  const { expenses, members } = await sara.sync();
  assert.equal(expenses.length, 1);
  assert.equal(members.find((person) => person.id === placeId)?.name, "Sara");
});

await check("another website cannot open the live socket", async () => {
  const answer = await fetch(`${BASE}/api/v1/live`, {
    headers: { ...ali.headers, Origin: "https://evil.example", Upgrade: "websocket" },
  }).catch(() => null);
  assert.notEqual(answer?.status, 101);
});

await check("two people editing one version: the second gets a conflict", async () => {
  const edit = (title: string): Op => ({
    base: firstKey,
    data: dinner(title),
    id: firstId,
    type: "expense.put",
  });
  const answers = await Promise.all([
    ali.ops(groupId, [edit("Ali's title")]),
    sara.ops(groupId, [edit("Sara's title")]),
  ]);
  assert.deepEqual(answers.map((answer) => answer.status).toSorted(), [200, 409]);
});

await check("ten people writing at once all get through or are told to retry", async () => {
  const before = (await ali.sync()).expenses.length;
  const answers = await Promise.all(
    Array.from({ length: 10 }, (_, index) =>
      (index % 2 ? ali : sara).ops(groupId, [
        {
          base: null,
          data: dinner(`Race ${index}`),
          id: crypto.randomUUID(),
          type: "expense.put",
        },
      ]),
    ),
  );
  const saved = answers.filter((answer) => answer.status === 200).length;
  assert.ok(answers.every((answer) => [200, 503].includes(answer.status)));
  assert.equal((await ali.sync()).expenses.length, before + saved);
});

await check("sync sends only what is new, and deletions", async () => {
  const { cursors, expenses } = await ali.sync();
  assert.equal((await ali.sync(cursors)).expenses.length, 0);
  const victim = expenses.at(-1)!;
  await sara.ops(groupId, [{ base: victim.lastOpId, id: victim.id, type: "expense.delete" }]);
  const next = await ali.sync(cursors);
  assert.deepEqual(
    next.expenses.map((row) => [row.id, row.deletedAt !== null]),
    [[victim.id, true]],
  );
  assert.ok(!(await ali.sync()).expenses.some((row) => row.id === victim.id));
});

await check("a long history arrives whole, over several pages", async () => {
  const ids = new Set<string>();
  for (let batch = 0; batch < 22; batch += 1) {
    const ops = Array.from({ length: 25 }, (_, index): Op => {
      const id = crypto.randomUUID();
      ids.add(id);
      return { base: null, data: dinner(`Row ${batch}.${index}`), id, type: "expense.put" };
    });
    assert.equal((await ali.ops(groupId, ops)).status, 200);
  }
  let cursors = {};
  let pages = 0;
  const seen: string[] = [];
  for (let more = true; more; pages += 1) {
    const page = await ali.sync(cursors);
    ({ cursors, more } = page);
    seen.push(...page.expenses.map((row) => row.id));
  }
  assert.ok(pages > 1);
  assert.equal(new Set(seen).size, seen.length);
  assert.ok([...ids].every((id) => seen.includes(id)));
});

await check("the scheduled job adds a due expense once", async () => {
  const ruleId = crypto.randomUUID();
  const { date: _, ...money } = dinner("Rent", { category: "bills", sub: "rent" });
  const data: RecurringData = {
    ...money,
    frequency: "monthly",
    nextDate: today(),
    startDate: addDays(today(), -31),
  };
  assert.equal(
    (await ali.ops(groupId, [{ base: null, data, id: ruleId, type: "recurring.put" }])).status,
    200,
  );
  const trigger = `${BASE}/cdn-cgi/local/explorer/api/local/scheduled?worker=billicious`;
  for (let time = 0; time < 2; time += 1) {
    const answer = await fetch(trigger, {
      body: JSON.stringify({ cron: "5 * * * *" }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    assert.ok(answer.ok, `${answer.status} ${await answer.text()}`);
  }
  let cursors = {};
  const rents: string[] = [];
  const places = new Set<string>();
  for (let more = true; more;) {
    const page = await ali.sync(cursors);
    ({ cursors, more } = page);
    rents.push(...page.expenses.filter((row) => row.title === "Rent").map((row) => row.date));
    for (const row of page.expenses)
      if (row.title === "Rent") places.add(`${row.category}/${row.sub}`);
    for (const rule of page.recurring) assert.ok(rule.nextDate > today());
  }
  assert.deepEqual(rents, [today()]);
  assert.deepEqual([...places], ["bills/rent"]);

  const stuck = await sara.ops(groupId, [{ id: placeId, type: "member.remove" }]);
  assert.equal(stuck.status, 422);
});

await check("only the owner deletes a group, and nobody leaves owing money", async () => {
  assert.equal((await sara.ops(groupId, [{ type: "group.delete" }])).status, 403);
  assert.equal(
    (await sara.ops(groupId, [{ id: placeId, type: "member.remove" }])).body.error,
    "not_settled",
  );
  assert.equal((await ali.ops(groupId, [{ type: "group.resetInvite" }])).status, 200);
  assert.equal((await outsider.call("GET", `invites/${token}`)).status, 404);
  assert.equal((await ali.ops(groupId, [{ type: "group.delete" }])).status, 200);
  assert.equal((await sara.sync()).groups.length, 0);
  assert.equal((await sara.ops(groupId, [addFirst])).status, 404);
});

await check("leaving hands the group on, and coming back keeps your place", async () => {
  const id = crypto.randomUUID();
  await ali.ops(
    id,
    create.map(
      (op) =>
        ({
          ...op,
          ...("id" in op ? { id: crypto.randomUUID() } : { memberId: crypto.randomUUID() }),
        }) as Op,
    ),
  );
  const mine = (await ali.sync()).members.find((row) => row.groupId === id && row.name === "Ali")!;
  const leave: Op = { id: mine.id, type: "member.remove" };
  assert.equal((await ali.ops(id, [leave])).status, 403);
  const invite = (await ali.sync()).groups.find((row) => row.id === id)!.inviteToken;
  await sara.call("POST", `invites/${invite}`, { memberId: null });
  assert.equal((await ali.ops(id, [leave])).status, 200);
  assert.equal((await ali.sync()).groups.length, 0);
  assert.equal((await ali.call("POST", `invites/${invite}`, { memberId: null })).status, 200);
  const back = await ali.sync();
  assert.ok(back.members.some((row) => row.id === mine.id && row.leftAt === null));
  assert.equal((await ali.ops(id, [{ type: "group.delete" }])).status, 403);
  assert.equal((await sara.ops(id, [{ type: "group.delete" }])).status, 200);
});

await check("people are found by username, without their email", async () => {
  const { body, status } = await ali.call("GET", `users/${usernameOf("Sara").toUpperCase()}`);
  assert.equal(status, 200);
  assert.deepEqual(Object.keys(body).toSorted(), ["id", "image", "name", "username"]);
  assert.equal((await ali.call("GET", "users/nobody_at_all")).status, 404);
  assert.equal((await ali.sync()).me?.username, usernameOf("Ali"));
});

const idOf = async (name: string): Promise<string> =>
  (await ali.call("GET", `users/${usernameOf(name)}`)).body.id;
/** Ali's group with a place kept for `name`. */
const groupWith = async (name: string) => {
  const id = crypto.randomUUID();
  const place = crypto.randomUUID();
  const ops: Op[] = [
    {
      currency: "INR",
      direct: false,
      memberId: crypto.randomUUID(),
      name: "Flat",
      type: "group.create",
    },
    { id: place, invite: await idOf(name), name: `${name} (guest)`, type: "member.add" },
  ];
  assert.equal((await ali.ops(id, ops)).status, 200);
  const token = (await ali.sync()).groups.find((row) => row.id === id)!.inviteToken;
  return { id, place, token };
};

await check("an invite shows only the group's name until it is accepted", async () => {
  const { id, place } = await groupWith("Sara");
  const before = await sara.sync();
  assert.ok(!before.groups.some((row) => row.id === id));
  assert.deepEqual(
    before.invites.map((row) => [row.id, row.name, row.invitedBy, row.people]),
    [[place, "Flat", "Ali", 1]],
  );
  assert.equal((await outsider.sync()).invites.length, 0);
  assert.equal((await outsider.call("POST", `invitations/${place}`, { accept: true })).status, 404);
  assert.equal((await sara.call("POST", `invitations/${place}`, { accept: true })).status, 200);
  const after = await sara.sync();
  assert.equal(after.invites.length, 0);
  assert.equal(after.members.find((row) => row.id === place)?.name, "Sara");

  // She leaves and is asked back, to the place she had.
  assert.equal((await sara.ops(id, [{ id: place, type: "member.remove" }])).status, 200);
  const again = crypto.randomUUID();
  const ask: Op = { id: again, invite: await idOf("Sara"), name: "Sara", type: "member.add" };
  assert.equal((await ali.ops(id, [ask])).status, 200);
  assert.deepEqual(
    (await sara.sync()).invites.map((row) => row.id),
    [place],
  );
  assert.equal((await sara.call("POST", `invitations/${place}`, { accept: true })).status, 200);
  assert.ok(!(await ali.sync()).members.some((row) => row.id === again));
});

await check("a kept place cannot be taken by link, but its person can use the link", async () => {
  const { id, place, token: link } = await groupWith("Sara");
  assert.deepEqual((await outsider.call("GET", `invites/${link}`)).body.places, []);
  assert.equal((await outsider.call("POST", `invites/${link}`, { memberId: place })).status, 409);
  assert.equal((await sara.call("POST", `invites/${link}`, { memberId: null })).status, 200);
  const { invites, members } = await sara.sync();
  assert.equal(invites.length, 0);
  assert.equal(members.filter((row) => row.groupId === id).length, 2);
});

await check("a no is final, and an invite can be taken back", async () => {
  const { id, place } = await groupWith("Sara");
  const saraId = await idOf("Sara");
  assert.equal((await sara.call("POST", `invitations/${place}`, { accept: false })).status, 200);
  const ask = async (memberId: string): Promise<Op> => ({
    id: memberId,
    invite: saraId,
    name: "Sara",
    type: "member.add",
  });
  assert.equal((await ali.ops(id, [await ask(crypto.randomUUID())])).body.error, "declined");
  const again: Op = { id: place, type: "member.invite", userId: saraId };
  assert.equal((await ali.ops(id, [again])).body.error, "declined");

  const other = await groupWith("Sara");
  assert.equal((await sara.sync()).invites.length, 1);
  const undo: Op = { id: other.place, type: "member.invite", userId: null };
  assert.equal((await ali.ops(other.id, [undo])).status, 200);
  assert.equal((await sara.sync()).invites.length, 0);
  assert.equal(
    (await sara.call("POST", `invitations/${other.place}`, { accept: true })).status,
    404,
  );
  const redo: Op = { ...undo, userId: saraId };
  assert.equal((await ali.ops(other.id, [redo])).status, 200);
  // Removing the place takes the question with it, and leaves room to ask again.
  assert.equal((await ali.ops(other.id, [{ id: other.place, type: "member.remove" }])).status, 200);
  assert.equal((await sara.sync()).invites.length, 0);
  assert.equal((await ali.ops(other.id, [await ask(crypto.randomUUID())])).status, 200);
  assert.equal((await ali.ops(other.id, [{ type: "group.delete" }])).status, 200);
  assert.equal((await sara.sync()).invites.length, 0);
});

await check("reminders go to people with a device, once a day", async () => {
  const { id, place } = await groupWith("Sara");
  const remind = (from: typeof ali, memberId = place) =>
    from.call("POST", `groups/${id}/remind`, { memberId });
  assert.deepEqual((await remind(ali)).body, { sent: false });
  assert.equal((await sara.call("POST", `invitations/${place}`, { accept: true })).status, 200);
  assert.equal((await remind(outsider)).status, 404);

  const keys = { auth: "auth", p256dh: "p256dh" };
  const subscribe = (endpoint: string) => sara.call("POST", "devices", { endpoint, keys });
  for (const address of [
    "https://example.com/push",
    "http://fcm.googleapis.com/x",
    "https://fcm.googleapis.com.example.com/x",
    "https://127.0.0.1/x",
  ]) {
    assert.equal((await subscribe(address)).status, 422, address);
  }
  if (!(await sara.call("GET", "config")).body.push) return;
  assert.deepEqual((await remind(ali)).body, { sent: false });
  // These keys can't encrypt anything, so nothing leaves this computer.
  const endpoint = "https://fcm.googleapis.com/fcm/send/smoke";
  assert.equal((await subscribe(endpoint)).status, 200);
  assert.deepEqual((await remind(ali)).body, { sent: true });
  assert.equal((await remind(ali)).body.error, "reminded");
  assert.equal((await sara.call("DELETE", "devices", { endpoint })).status, 200);
  assert.deepEqual((await remind(ali)).body, { sent: false });
});

await check("a UPI ID reaches the people in your groups and nobody else", async () => {
  const setUpi = (upiId: string) =>
    fetch(`${BASE}/api/auth/update-user`, {
      body: JSON.stringify({ upiId }),
      headers: { ...ali.headers, "Content-Type": "application/json", Origin: BASE },
      method: "POST",
    });
  assert.equal((await setUpi("ali@okaxis&am=1")).status, 400);
  assert.equal((await setUpi("ali@okaxis")).status, 200);
  const { id, place } = await groupWith("Sara");
  assert.equal((await ali.sync()).me?.upiId, "ali@okaxis");
  assert.ok(!JSON.stringify((await sara.sync()).invites).includes("okaxis"));
  const found = await sara.call("GET", `users/${usernameOf("Ali")}`);
  assert.ok(!JSON.stringify(found.body).includes("okaxis"));
  assert.equal((await sara.call("POST", `invitations/${place}`, { accept: true })).status, 200);
  const seen = (await sara.sync()).members.find((row) => row.groupId === id && row.upiId);
  assert.equal(seen?.upiId, "ali@okaxis");
});

/** A group that Sara has joined, with a function for expenses the two share. */
const shared = async () => {
  const { id, place } = await groupWith("Sara");
  assert.equal((await sara.call("POST", `invitations/${place}`, { accept: true })).status, 200);
  const { members } = await ali.sync();
  const mine = members.find((row) => row.groupId === id && row.id !== place)!.id;
  const bill = (title: string) =>
    dinner(title, { owed: { [mine]: 501, [place]: 500 }, paid: { [mine]: 1001 } });
  const find = async (expenseId: string) =>
    (await ali.sync()).expenses.find((row) => row.id === expenseId);
  return { bill, find, id, place };
};

await check("comments are kept once, and never get in the way of an edit", async () => {
  const { bill, find, id } = await shared();
  const expenseId = crypto.randomUUID();
  const put = (title: string, base: string | null, key?: string) =>
    ali.ops(id, [{ base, data: bill(title), id: expenseId, type: "expense.put" }], key);
  const firstOp = crypto.randomUUID();
  assert.equal((await put("Lunch", null, firstOp)).status, 200);

  const commentId = crypto.randomUUID();
  const say: Op = { expenseId, id: commentId, text: "Was this lunch?", type: "comment.add" };
  assert.equal((await sara.ops(id, [say])).status, 200);
  assert.equal((await sara.ops(id, [say])).status, 200);
  assert.equal((await find(expenseId))?.comments.length, 1);
  assert.equal((await outsider.ops(id, [say])).status, 404);
  const unsay: Op = { expenseId, id: commentId, type: "comment.delete" };
  assert.equal((await ali.ops(id, [unsay])).status, 403);

  // Based on the version from before the comment, and still fine.
  assert.equal((await put("Dinner", firstOp)).status, 200);
  const edited = await find(expenseId);
  assert.deepEqual([edited?.title, edited?.comments.length], ["Dinner", 1]);
  assert.equal((await sara.ops(id, [unsay])).status, 200);
  assert.equal((await find(expenseId))?.comments.length, 0);

  const path = `expenses/${expenseId}/history`;
  const { versions } = (await sara.call("GET", path)).body;
  assert.deepEqual(
    versions.map((version: ExpenseData) => version.title),
    ["Lunch", "Dinner"],
  );
  assert.equal((await outsider.call("GET", path)).status, 404);
});

await check("a deleted expense comes back as it was, unless someone in it has left", async () => {
  const { bill, find, id, place } = await shared();
  const expenseId = crypto.randomUUID();
  const add: Op = { base: null, data: bill("Taxi"), id: expenseId, type: "expense.put" };
  assert.equal((await ali.ops(id, [add])).status, 200);
  const before = (await find(expenseId))!;
  const remove = (base: string) => ali.ops(id, [{ base, id: expenseId, type: "expense.delete" }]);
  const restore = (base: string) => ali.ops(id, [{ base, id: expenseId, type: "expense.restore" }]);
  const lastDeleted = async () =>
    (await ali.call("GET", `groups/${id}/deleted`)).body.expenses[0].lastOpId;

  assert.equal((await remove(before.lastOpId)).status, 200);
  assert.equal(await find(expenseId), undefined);
  assert.equal((await outsider.call("GET", `groups/${id}/deleted`)).status, 404);
  assert.equal((await restore(before.lastOpId)).status, 409);
  assert.equal((await restore(await lastDeleted())).status, 200);
  const after = (await find(expenseId))!;
  assert.deepEqual([after.owed, after.paid, after.amount], [before.owed, before.paid, 1001]);

  assert.equal((await remove(after.lastOpId)).status, 200);
  assert.equal((await ali.ops(id, [{ id: place, type: "member.remove" }])).status, 200);
  assert.equal((await restore(await lastDeleted())).body.error, "someone_left");
});

await check("nobody can show others a picture from any website", async () => {
  await groupWith("Sara");
  const response = await fetch(`${BASE}/api/auth/update-user`, {
    body: JSON.stringify({ image: "https://example.com/track.png", photo: "../x" }),
    headers: { ...ali.headers, "Content-Type": "application/json", Origin: BASE },
    method: "POST",
  });
  // Better Auth refuses the whole change because of `photo`, or takes only the image.
  assert.ok([200, 400].includes(response.status));
  const seen = [
    await sara.sync(),
    await ali.sync(),
    (await sara.call("GET", `users/${usernameOf("Ali")}`)).body,
  ];
  assert.ok(!JSON.stringify(seen).includes("example.com/track"));
});

const jpeg = (size = 2000) => {
  const bytes = new Uint8Array(size);
  bytes.set([0xff, 0xd8, 0xff]);
  return bytes;
};
const send = async (
  who: typeof ali,
  method: string,
  path: string,
  body?: Uint8Array<ArrayBuffer>,
) => {
  const { headers, status } = await fetch(`${BASE}${path}`, { body, headers: who.headers, method });
  return { status, type: headers.get("Content-Type") };
};

await check("your own photo shows up for others, and the old one goes away", async () => {
  if (!(await ali.call("GET", "config")).body.photos) return;
  await groupWith("Sara");
  const imageOf = async (): Promise<string | null> =>
    (await sara.call("GET", `users/${usernameOf("Ali")}`)).body.image;
  const mine = "/api/v1/me/photo";
  assert.equal((await send(ali, "PUT", mine, new Uint8Array(2000))).status, 422);
  assert.equal((await send(ali, "PUT", mine, jpeg(1024 * 1024 + 1))).status, 422);
  assert.equal((await send(ali, "PUT", mine, jpeg())).status, 200);
  const first = (await imageOf())!;
  assert.deepEqual(await send(sara, "GET", first), { status: 200, type: "image/jpeg" });
  assert.equal((await fetch(`${BASE}${first}`)).status, 401);
  assert.equal((await send(ali, "PUT", mine, jpeg())).status, 200);
  const second = (await imageOf())!;
  assert.notEqual(second, first);
  // Deleting the old file happens after the answer.
  await new Promise((resolve) => setTimeout(resolve, 500));
  assert.equal((await send(sara, "GET", first)).status, 404);
  assert.equal((await send(ali, "DELETE", mine)).status, 200);
  assert.equal(await imageOf(), null);
});

await check("a receipt's photo stays inside its group", async () => {
  if (!(await ali.call("GET", "config")).body.photos) return;
  const { bill, find, id } = await shared();
  const expenseId = crypto.randomUUID();
  const photo = crypto.randomUUID();
  const path = `/api/v1/groups/${id}/photos/${photo}`;
  const add: Op = { base: null, data: bill("Hotel"), id: expenseId, type: "expense.put" };
  const name = (to: string | null): Op => ({ id: expenseId, photo: to, type: "expense.photo" });
  assert.equal((await ali.ops(id, [add])).status, 200);
  assert.equal((await send(ali, "PUT", path, jpeg())).status, 404);
  assert.equal((await ali.ops(id, [name(photo)])).status, 200);
  assert.equal((await send(outsider, "PUT", path, jpeg())).status, 404);
  assert.equal((await send(ali, "PUT", path, jpeg())).status, 200);
  assert.equal((await send(sara, "GET", path)).status, 200);
  assert.equal((await send(outsider, "GET", path)).status, 404);
  const before = (await find(expenseId))!;
  assert.equal(before.photo, photo);
  // Editing the expense keeps it, also when the edit began before the photo.
  const edit: Op = { ...add, base: before.lastOpId, data: bill("Hostel") };
  assert.equal((await sara.ops(id, [edit])).status, 200);
  assert.equal((await find(expenseId))?.photo, photo);
  assert.equal((await sara.ops(id, [name(null)])).status, 200);
  await new Promise((resolve) => setTimeout(resolve, 500));
  assert.equal((await send(ali, "GET", path)).status, 404);
});

await check("exchange rates arrive and are kept", async () => {
  const { body, status } = await ali.call("GET", "rates/2026-12-01");
  assert.equal(status, 200);
  assert.ok(body.rates.INR > 50 && body.rates.USD > 0.5 && body.rates.EUR === 1);
  assert.equal((await ali.call("GET", "rates/2026-12-01")).body.fetchedAt, body.fetchedAt);
  assert.equal((await ali.call("GET", "rates/yesterday")).status, 422);
});

await check("cloud AI refuses bad requests and stops at the daily limit", async () => {
  const ask = {
    currency: "INR",
    kind: "sentence",
    people: ["Ali"],
    text: "Tea 20",
    today: today(),
  };
  assert.equal((await fetch(`${BASE}/api/v1/ai/parse`, { method: "POST" })).status, 401);
  assert.equal(
    (await outsider.call("POST", "ai/parse", { ...ask, text: "a".repeat(6001) })).status,
    422,
  );
  // 200 with a Cloudflare login, 503 without one.
  assert.ok([200, 503].includes((await outsider.call("POST", "ai/parse", ask)).status));
  const answers = await Promise.all(
    Array.from({ length: 25 }, () => outsider.call("POST", "ai/parse", ask)),
  );
  assert.equal(answers.filter(({ status }) => status === 429).length, 1);
});

const redirect = "http://127.0.0.1:9999/callback";
const json = { "Content-Type": "application/json", Origin: BASE };

/** An app registers itself once, whoever uses it. */
const register = async () => {
  const response = await fetch(`${BASE}/api/auth/oauth2/register`, {
    body: JSON.stringify({
      client_name: "Smoke test",
      grant_types: ["authorization_code", "refresh_token"],
      redirect_uris: [redirect],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    }),
    headers: json,
    method: "POST",
  });
  assert.ok(response.ok, `${response.status} ${await response.clone().text()}`);
  return ((await response.json()) as { client_id: string }).client_id;
};

const verifier = "v".repeat(64);

/** An app asks for access and someone signed in answers. Gives the app's code, if it got one. */
const answer = async (clientId: string, who: typeof ali, accept: boolean) => {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = Buffer.from(hash).toString("base64url");
  const query = new URLSearchParams({
    client_id: clientId,
    code_challenge: challenge,
    code_challenge_method: "S256",
    redirect_uri: redirect,
    response_type: "code",
    scope: "expenses offline_access",
    state: "s",
  });
  const asked = await fetch(`${BASE}/api/auth/oauth2/authorize?${query}`, {
    headers: who.headers,
    redirect: "manual",
  });
  const page = new URL(asked.headers.get("location") ?? "", BASE);
  assert.equal(page.pathname, "/consent");
  const shown = await who.call("POST", "consent", { query: page.search });
  assert.deepEqual(shown.body, { name: "Smoke test", sendsTo: "127.0.0.1:9999" });
  const faked = page.search.replace("9999", "9998");
  assert.equal((await who.call("POST", "consent", { query: faked })).status, 404);

  const answered = await fetch(`${BASE}/api/auth/oauth2/consent`, {
    body: JSON.stringify({ accept, oauth_query: page.search.slice(1) }),
    // A browser says this by itself, and gets the address to go to instead of being sent there.
    headers: { ...json, ...who.headers, "Sec-Fetch-Mode": "cors" },
    method: "POST",
  });
  const { url } = (await answered.json()) as { url: string };
  return new URL(url).searchParams.get("code");
};

/** Connects an app the way Claude does. */
const connect = async (clientId: string, who: typeof ali) => {
  const code = await answer(clientId, who, true);
  const exchanged = await fetch(`${BASE}/api/auth/oauth2/token`, {
    body: new URLSearchParams({
      client_id: clientId,
      code: code ?? "",
      code_verifier: verifier,
      grant_type: "authorization_code",
      redirect_uri: redirect,
      resource: `${BASE}/api/mcp`,
    }),
    headers: { Origin: BASE },
    method: "POST",
  });
  assert.ok(exchanged.ok, `${exchanged.status} ${await exchanged.clone().text()}`);
  const { access_token: token, refresh_token: refresh } = (await exchanged.json()) as {
    access_token: string;
    refresh_token: string;
  };

  const rpc = (method: string, params: unknown) =>
    fetch(`${BASE}/api/mcp`, {
      body: JSON.stringify({ id: 1, jsonrpc: "2.0", method, params }),
      headers: {
        Accept: "application/json, text/event-stream",
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "MCP-Protocol-Version": "2025-11-25",
      },
      method: "POST",
    });
  const read = async (response: Response) => {
    const text = await response.text();
    // The older protocol answers with an event stream of one message.
    return JSON.parse(/^data: (.+)$/m.exec(text)?.[1] ?? text);
  };
  const use = async (name: string, input: unknown = {}) => {
    const { result } = await read(await rpc("tools/call", { arguments: input, name }));
    const { text } = result.content[0];
    return { failed: Boolean(result.isError), value: result.isError ? text : JSON.parse(text) };
  };
  return { read, refresh, rpc, token, use };
};

await check("an AI assistant can read and add for the person who allowed it", async () => {
  assert.equal((await fetch(`${BASE}/api/mcp`, { method: "POST" })).status, 401);
  const clientId = await register();
  assert.equal(await answer(clientId, ali, false), null);

  const { find, id, place } = await shared();
  const { read, refresh, rpc, token: access, use } = await connect(clientId, ali);
  const { result } = await read(await rpc("tools/list", {}));
  assert.equal(result.tools.length, 7);
  // Its token opens nothing else.
  const elsewhere = await fetch(`${BASE}/api/v1/sync`, {
    body: JSON.stringify({ cursors: {} }),
    headers: { Authorization: `Bearer ${access}` },
    method: "POST",
  });
  assert.equal(elsewhere.status, 401);

  const add = { amount: "1000.02", date: today(), groupId: id, title: "Boat 50%" };
  const first = await use("add_expense", add);
  assert.equal(first.value.added, true, JSON.stringify(first));
  assert.equal((await find(first.value.id))?.amount, 100_002);
  const again = await use("add_expense", add);
  assert.deepEqual([again.value.added, again.value.id], [false, first.value.id]);
  const uneven = await use("add_expense", {
    ...add,
    amount: "1000",
    sharedBy: [
      { person: "me", value: "70" },
      { person: place, value: "30" },
    ],
    split: "percent",
    title: "Hotel",
  });
  assert.equal((await find(uneven.value.id))?.owed[place], 30_000);
  // Money that came back lowers what was spent, and its sides are swapped only where it is saved.
  const refund = await use("add_expense", {
    ...add,
    amount: "200",
    refund: true,
    title: "Deposit",
  });
  assert.equal(refund.value.sharedBy.length, 2);
  const saved = await find(refund.value.id);
  assert.equal(saved?.kind, "refund");
  assert.deepEqual(
    [Object.values(saved.owed), Object.values(saved.paid)],
    [[20_000], [10_000, 10_000]],
  );
  assert.equal(
    (await use("get_spending", { groupId: id, whose: "everyone" })).value.spending[0].total,
    "1800.02 INR",
  );
  assert.equal(
    (await ali.ops(id, [{ base: saved.lastOpId, id: saved.id, type: "expense.delete" }])).status,
    200,
  );
  const ride = { ...add, category: "Transport", subcategory: "Uber", title: "Home" };
  const toDelete = await find((await use("add_expense", ride)).value.id);
  assert.deepEqual([toDelete?.category, toDelete?.sub], ["transport", "uber"]);
  const rides = { category: "transport", groupId: id, subcategory: "uber" };
  const [taken] = (await use("find_expenses", rides)).value.expenses;
  assert.deepEqual([taken.category, taken.subcategory], ["Transport", "Uber"]);
  assert.equal(
    (await ali.ops(id, [{ base: toDelete!.lastOpId, id: toDelete!.id, type: "expense.delete" }]))
      .status,
    200,
  );
  for (const wrong of [
    { amount: "ten" },
    { category: "nonsense" },
    { category: "food", subcategory: "uber" },
    { subcategory: "uber" },
    { groupId: crypto.randomUUID() },
    { paidBy: crypto.randomUUID() },
    { split: "exact" },
    { sharedBy: [{ person: "me", value: "20" }], split: "percent" },
  ]) {
    assert.ok((await use("add_expense", { ...add, ...wrong })).failed, JSON.stringify(wrong));
  }

  const [listed] = (await use("list_groups", { groupId: id })).value.groups;
  assert.deepEqual(listed.payments, [{ amount: "800.01 INR", from: "Sara", to: "me" }]);
  const found = await use("find_expenses", { groupId: id, text: "50%" });
  assert.deepEqual(
    found.value.expenses.map((row: { title: string }) => row.title),
    ["Boat 50%"],
  );
  const { spending } = (await use("get_spending", { groupId: id, whose: "everyone" })).value;
  assert.equal(spending[0].total, "2000.02 INR");

  assert.ok((await use("add_comment", { expenseId: first.value.id, text: "Fun" })).value.added);
  assert.equal((await find(first.value.id))?.comments[0]?.text, "Fun");
  const pay = { amount: "800.01", date: today(), from: place, groupId: id, to: "me" };
  assert.ok((await use("add_payment", pay)).value.added);
  assert.ok((await use("send_reminder", { groupId: id, person: place })).failed);

  // Someone else's assistant sees nothing of it, and each person has to allow the app themselves.
  const stranger = (await connect(clientId, outsider)).use;
  assert.deepEqual((await stranger("list_groups", { groupId: id })).value.groups, []);
  assert.deepEqual((await stranger("find_expenses", { groupId: id })).value.expenses, []);
  assert.ok((await stranger("add_expense", add)).failed);
  assert.ok((await stranger("add_comment", { expenseId: first.value.id, text: "Hi" })).failed);

  // Disconnecting works at once, and only for the person who did it.
  const appsOf = async (who: typeof ali) => (await who.call("GET", "access")).body.apps;
  assert.deepEqual(
    (await appsOf(ali)).map(({ since: _, ...app }: { since: number }) => app),
    [{ clientId, name: "Smoke test", sendsTo: "127.0.0.1:9999" }],
  );
  assert.equal((await ali.call("DELETE", `access/apps/${clientId}`)).status, 200);
  assert.deepEqual(await appsOf(ali), []);
  assert.equal((await rpc("tools/list", {})).status, 401);
  const renewed = await fetch(`${BASE}/api/auth/oauth2/token`, {
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: "refresh_token",
      refresh_token: refresh,
    }),
    headers: { Origin: BASE },
    method: "POST",
  });
  assert.equal(renewed.status, 400);
  assert.equal((await appsOf(outsider)).length, 1);
  assert.equal((await stranger("list_groups")).failed, false);
});

await check(
  "signing out another device ends its session, notifications and connection",
  async () => {
    const phone = await enter(
      "sign-in",
      { email: emailOf("Sara") },
      "Mozilla/5.0 (Linux; Android 16) Chrome/143.0 Mobile Safari/537.36",
    );
    const { body } = await phone.call("GET", "access");
    assert.equal(body.devices.length, 2);
    const mine = body.devices.find(({ current }: { current: boolean }) => current);
    assert.match(mine.userAgent, /Android/);
    assert.ok(!JSON.stringify(body).includes("token"));

    const heard: string[] = [];
    const socket = new WebSocket(`${BASE.replace("http", "ws")}/api/v1/live`, {
      headers: phone.headers,
    } as never);
    await new Promise((resolve) => (socket.onopen = resolve));
    socket.onmessage = ({ data }) => heard.push(String(data));
    const closed = new Promise((resolve) => (socket.onclose = resolve));

    const { id, place } = await shared();
    const remind = async () =>
      (await ali.call("POST", `groups/${id}/remind`, { memberId: place })).body;
    const { push } = (await sara.call("GET", "config")).body;
    if (push) {
      const endpoint = "https://fcm.googleapis.com/fcm/send/phone";
      await phone.call("POST", "devices", { endpoint, keys: { auth: "auth", p256dh: "p256dh" } });
      assert.deepEqual(await remind(), { sent: true });
    }

    // Someone else can neither see nor end it.
    assert.equal((await outsider.call("DELETE", `access/sessions/${mine.id}`)).status, 200);
    assert.equal((await phone.call("GET", "access")).status, 200);

    heard.length = 0;
    assert.equal((await sara.call("DELETE", `access/sessions/${mine.id}`)).status, 200);
    assert.equal((await phone.call("GET", "access")).status, 401);
    await closed;
    assert.deepEqual(heard, ["sync"]);
    assert.deepEqual(await remind(), { sent: false });
    assert.equal((await sara.call("GET", "access")).body.devices.length, 1);
  },
);

await check("an app that knows no subcategories doesn't lose them", async () => {
  const { bill, find, id } = await shared();
  const expenseId = crypto.randomUUID();
  const put = async (change: Partial<ExpenseData>) => {
    const base = (await find(expenseId))?.lastOpId ?? null;
    const data = { ...bill("Dinner"), ...change };
    const op: Op = { base, data, id: expenseId, type: "expense.put" };
    assert.equal((await ali.ops(id, [op])).status, 200);
    return (await find(expenseId))?.sub;
  };
  assert.equal(await put({}), null);
  assert.equal(await put({ sub: "swiggy" }), "swiggy");
  assert.equal(await put({ title: "Late dinner" }), "swiggy");
  assert.equal(await put({ sub: "" }), "");
  assert.equal(await put({ sub: "zomato" }), "zomato");
  assert.equal(await put({ category: "travel" }), null);
});

await check("a group's own categories: everyone adds, nothing gets lost", async () => {
  const { bill, id } = await shared();
  const own = (name: string, change: object = {}) =>
    ({
      color: "#a9bbf5",
      icon: "bowl-food",
      id: `own-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
      name,
      parent: "food",
      type: "category.put",
      ...change,
    }) as Op & { id: string };
  const listed = async (who: typeof ali) =>
    (await who.sync()).groups.find((group) => group.id === id)?.categories ?? [];

  const [mess, band] = [own("Hostel mess"), own("The band", { parent: null })];
  const both = await Promise.all([ali.ops(id, [mess]), sara.ops(id, [band])]);
  assert.deepEqual(
    both.map(({ status }) => status),
    [200, 200],
  );
  assert.deepEqual((await listed(sara)).map(({ name }) => name).toSorted(), [
    "Hostel mess",
    "The band",
  ]);
  assert.equal((await outsider.ops(id, [own("Mine")])).status, 404);
  for (const wrong of [
    own("Hostel mess"),
    own("Deep", { parent: mess.id }),
    own("Logo", { icon: "brand-swiggy" }),
    own("Paint", { color: "red" }),
    own("Key", { id: "food" }),
  ]) {
    assert.ok((await ali.ops(id, [wrong])).status >= 400, JSON.stringify(wrong));
  }

  const expenseId = crypto.randomUUID();
  const data = { ...bill("Thursday"), category: "food", sub: mess.id };
  const ops: Op[] = [
    { base: null, data, id: expenseId, type: "expense.put" },
    { on: true, type: "group.view" },
  ];
  assert.equal((await ali.ops(id, ops)).status, 200);
  assert.equal((await sara.ops(id, [{ id: mess.id, type: "category.remove" }])).status, 200);
  assert.equal((await listed(ali)).find((one) => one.id === mess.id)?.hidden, true);
  // Still named on the page for people without an account, but without its ID.
  const token = (await ali.sync()).groups.find((group) => group.id === id)?.viewToken;
  const text = await (await fetch(`${BASE}/api/v1/view/${token}`)).text();
  assert.equal(JSON.parse(text).expenses[0].look.label, "Hostel mess");
  assert.ok(!text.includes("own-"));

  const many = Array.from({ length: 49 }, (_, at) => own(`Own ${at}`));
  assert.equal((await ali.ops(id, many.slice(0, 25))).status, 200);
  assert.equal((await ali.ops(id, many.slice(25))).status, 200);
  assert.equal((await ali.ops(id, [own("One more")])).status, 422);
});

await check("a usual split, a budget and muting, which nobody else can see", async () => {
  const { bill, id, place } = await shared();
  const { groups, members } = await ali.sync();
  const mine = members.find((row) => row.groupId === id && row.id !== place)!.id;
  assert.deepEqual(
    [groups.find((group) => group.id === id)!].map(({ budget, defaultSplit }) => [
      budget,
      defaultSplit,
    ]),
    [[null, null]],
  );
  const update = (change: object) => ali.ops(id, [{ ...change, type: "group.update" } as Op]);
  const split = { mode: "percent", weights: { [mine]: 6000, [place]: 4000 } };
  const budget = { amount: 2000, period: "month" };
  assert.equal((await update({ budget, defaultSplit: split })).status, 200);
  assert.equal((await update({ name: "Goa again" })).status, 200);
  const seen = (await sara.sync()).groups.find((group) => group.id === id)!;
  assert.deepEqual([seen.budget, seen.defaultSplit, seen.name], [budget, split, "Goa again"]);
  for (const weights of [{ [mine]: 6000 }, { [mine]: 6000, [crypto.randomUUID()]: 4000 }]) {
    assert.equal((await update({ defaultSplit: { mode: "percent", weights } })).status, 422);
  }

  assert.equal((await sara.ops(id, [{ muted: true, type: "group.mute" }])).status, 200);
  const mutedFor = async (who: typeof ali) =>
    (await who.sync()).members.find((row) => row.id === place)!.muted;
  assert.deepEqual([await mutedFor(sara), await mutedFor(ali)], [true, false]);

  // Goes over the budget, which reads the total in the same batch.
  const put: Op = { base: null, data: bill("Boat"), id: crypto.randomUUID(), type: "expense.put" };
  assert.equal((await ali.ops(id, [put])).status, 200);
  const again: Op = { ...put, id: crypto.randomUUID() };
  assert.equal((await ali.ops(id, [again])).status, 200);
  assert.equal((await update({ budget: null, defaultSplit: null })).status, 200);
});

await check("a view-only link shows a group to anyone, until it is turned off", async () => {
  const { bill, id, place } = await shared();
  const expenseId = crypto.randomUUID();
  const data = { ...bill("Boat"), notes: "secret note" };
  const ops: Op[] = [
    { base: null, data, id: expenseId, type: "expense.put" },
    { expenseId, id: crypto.randomUUID(), text: "secret comment", type: "comment.add" },
  ];
  assert.equal((await ali.ops(id, ops)).status, 200);
  const turn = (who: typeof ali, on: boolean) => who.ops(id, [{ on, type: "group.view" }]);
  assert.equal((await turn(sara, true)).status, 403);
  assert.equal((await turn(ali, true)).status, 200);
  const { groups, me, members } = await sara.sync();
  const token = groups.find((group) => group.id === id)!.viewToken!;

  const look = () => fetch(`${BASE}/api/v1/view/${token}`);
  const answer = await look();
  assert.equal(answer.status, 200);
  const text = await answer.text();
  const view = JSON.parse(text);
  assert.deepEqual(
    [view.spent, view.people.length, view.debts.length, view.expenses[0].title],
    [1001, 2, 1, "Boat"],
  );
  const owner = members.find((row) => row.groupId === id && row.id !== place)!;
  for (const hidden of [
    id,
    place,
    expenseId,
    owner.userId,
    me?.id,
    usernameOf("Ali"),
    "secret",
    "@",
    "okaxis",
  ]) {
    assert.ok(hidden && !text.includes(hidden), `shows ${hidden}`);
  }
  assert.equal((await turn(ali, false)).status, 200);
  assert.equal((await look()).status, 404);
  assert.equal((await fetch(`${BASE}/api/v1/view/null`)).status, 404);
});

process.exit();

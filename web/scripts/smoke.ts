/**
 * Checks the API end to end with real accounts. Start `bun run dev`, then `bun run smoke`.
 * It leaves test accounts behind, so it only runs against this computer.
 */
import { strict as assert } from "node:assert";

import type { SyncResponse } from "../src/api/sync";
import { addDays, today } from "../src/lib/dates";
import type { ExpenseData, Op, RecurringData } from "../src/lib/ops";

const BASE = "http://localhost:3000";
const run = Date.now();

const signUp = async (name: string) => {
  const response = await fetch(`${BASE}/api/auth/sign-up/email`, {
    body: JSON.stringify({
      email: `${name}.${run}@example.com`,
      name,
      password: "correct horse 9",
    }),
    headers: { "Content-Type": "application/json", Origin: BASE },
    method: "POST",
  });
  // The bearer token is what the Android app will use.
  const token = response.headers.get("set-auth-token");
  assert.ok(token, `sign-up failed: ${response.status} ${await response.text()}`);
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
  const { date: _, ...money } = dinner("Rent");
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
  for (let more = true; more;) {
    const page = await ali.sync(cursors);
    ({ cursors, more } = page);
    rents.push(...page.expenses.filter((row) => row.title === "Rent").map((row) => row.date));
    for (const rule of page.recurring) assert.ok(rule.nextDate > today());
  }
  assert.deepEqual(rents, [today()]);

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
          ...("id" in op ? { id: crypto.randomUUID() } : { memberId: aliId.replace(/^./, "0") }),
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

process.exit();

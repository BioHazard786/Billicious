/** Member id to whole minor units. */
export type Amounts = Record<string, number>;

export interface Item {
  amount: number;
  members: string[];
  name: string;
}

const sum = (amounts: Amounts) => Object.values(amounts).reduce((total, part) => total + part, 0);

/** Plain code-unit order, which Kotlin's compareTo shares. Locale order would differ by device. */
const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Splits a total by weight without losing or inventing a unit. What rounding leaves over goes to
 * the largest remainders, then the lowest ids. Every other split is built on this.
 */
export const allocate = (total: number, weights: Amounts): Amounts => {
  const ids = Object.keys(weights).toSorted(byId);
  const totalWeight = ids.reduce((all, id) => all + BigInt(weights[id] ?? 0), 0n);
  if (totalWeight <= 0n || total < 0) {
    throw new Error("Nothing to split between");
  }
  const parts = ids.map((id) => {
    // BigInt, because amount × weight can pass what a number holds exactly.
    const scaled = BigInt(total) * BigInt(weights[id] ?? 0);
    return { id, remainder: scaled % totalWeight, share: Number(scaled / totalWeight) };
  });
  let left = total - parts.reduce((given, part) => given + part.share, 0);
  for (const part of parts.toSorted((a, b) =>
    a.remainder === b.remainder ? byId(a.id, b.id) : a.remainder > b.remainder ? -1 : 1,
  )) {
    if (left === 0) break;
    part.share += 1;
    left -= 1;
  }
  return Object.fromEntries(parts.map(({ id, share }) => [id, share]));
};

export const splitEqually = (total: number, members: string[]) =>
  allocate(total, Object.fromEntries(members.map((id) => [id, 1])));

/** Each person's items first, then the whole bill in that proportion, which spreads tax, tip and discounts. */
export const splitItems = (total: number, items: Pick<Item, "amount" | "members">[]) => {
  const eaten: Amounts = {};
  for (const item of items) {
    if (item.amount === 0) continue;
    for (const [id, share] of Object.entries(splitEqually(item.amount, item.members))) {
      eaten[id] = (eaten[id] ?? 0) + share;
    }
  }
  return allocate(total, eaten);
};

/** `rate` is a decimal string, so no client rounds it through a float. Halves round up. */
export const convert = (amount: number, rate: string, fromDigits: number, toDigits: number) => {
  const [whole = "0", fraction = ""] = rate.split(".");
  const top = BigInt(amount) * BigInt(whole + fraction) * 10n ** BigInt(toDigits);
  const bottom = 10n ** BigInt(fraction.length + fromDigits);
  return Number((top * 2n + bottom) / (bottom * 2n));
};

export interface MoneyMove {
  /** In the expense's own currency. */
  amount: number;
  /** The same total in the group's currency. */
  groupAmount: number;
  owed: Amounts;
  paid: Amounts;
}

/** What each person is up or down from one expense, in the group's currency. */
export const netOf = ({ amount, groupAmount, owed, paid }: MoneyMove): Amounts => {
  const [paidHere, owedHere] =
    amount === groupAmount
      ? [paid, owed]
      : [allocate(groupAmount, paid), allocate(groupAmount, owed)];
  const net: Amounts = {};
  for (const [id, part] of Object.entries(paidHere)) net[id] = (net[id] ?? 0) + part;
  for (const [id, part] of Object.entries(owedHere)) net[id] = (net[id] ?? 0) - part;
  return net;
};

/** Positive: the group owes them. Always adds up to zero. */
export const balancesOf = (moves: MoneyMove[]): Amounts => {
  const balances: Amounts = {};
  for (const move of moves) {
    for (const [id, part] of Object.entries(netOf(move))) balances[id] = (balances[id] ?? 0) + part;
  }
  return balances;
};

export interface Debt {
  amount: number;
  from: string;
  to: string;
}

const largest = (balances: Amounts, sign: 1 | -1) =>
  Object.entries(balances)
    .filter(([, amount]) => amount * sign > 0)
    .toSorted(([a, x], [b, y]) => (y - x) * sign || byId(a, b))[0];

/** Settles everyone in at most one payment fewer than there are people. */
export const simplify = (balances: Amounts): Debt[] => {
  if (sum(balances) !== 0) throw new Error("Balances must add up to zero");
  const left = { ...balances };
  const debts: Debt[] = [];
  for (;;) {
    const debtor = largest(left, -1);
    const creditor = largest(left, 1);
    if (!debtor || !creditor) return debts;
    const amount = Math.min(-debtor[1], creditor[1]);
    debts.push({ amount, from: debtor[0], to: creditor[0] });
    left[debtor[0]] = debtor[1] + amount;
    left[creditor[0]] = creditor[1] - amount;
  }
};

/** Who owes whom from the expenses they shared, without rerouting debts through other people. */
export const directDebts = (moves: MoneyMove[]): Debt[] => {
  const owes = new Map<string, Debt>();
  for (const move of moves) {
    for (const { amount, from, to } of simplify(netOf(move))) {
      const [low, high] = byId(from, to) < 0 ? [from, to] : [to, from];
      const key = JSON.stringify([low, high]);
      const pair = owes.get(key) ?? { amount: 0, from: low, to: high };
      pair.amount += from === low ? amount : -amount;
      owes.set(key, pair);
    }
  }
  return [...owes.values()]
    .filter(({ amount }) => amount !== 0)
    .map(({ amount, from, to }) =>
      amount > 0 ? { amount, from, to } : { amount: -amount, from: to, to: from },
    )
    .toSorted((a, b) => b.amount - a.amount || byId(a.from, b.from) || byId(a.to, b.to));
};

/** Who pays whom: with the fewest payments, or exactly as the expenses were shared. */
export const debtsOf = (
  group: { simplify: boolean },
  balances: Amounts,
  moves: MoneyMove[],
): Debt[] => (group.simplify ? simplify(balances) : directDebts(moves));

/**
 * A refund is saved with its sides swapped: whoever got the money "owes" it, and those who share it
 * "paid". So balances need no special case. This swaps them, and swaps them back to show or edit.
 */
export const swapRefund = <T extends Pick<MoneyMove, "owed" | "paid"> & { kind: string }>(
  row: T,
): T => (row.kind === "refund" ? { ...row, owed: row.paid, paid: row.owed } : row);

/** What an expense cost everyone, or one person, in the group's currency. Below zero for a refund. */
export const costOf = (row: MoneyMove & { kind: string }, memberId: string | null) => {
  const { groupAmount, kind, owed } = swapRefund(row);
  const cost = memberId === null ? groupAmount : (allocate(groupAmount, owed)[memberId] ?? 0);
  return kind === "refund" && cost !== 0 ? -cost : cost;
};

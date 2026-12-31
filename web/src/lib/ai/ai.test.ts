import { expect, test } from "bun:test";

import { fillFrom, parseReading, type ReadRequest } from "@/lib/ai/reading";
import { isMoneyIn, readReceiptByRules, readSentenceByRules } from "@/lib/ai/rules";

const people = [
  { id: "z", name: "Zoya" },
  { id: "s", name: "Sara Khan" },
  { id: "k", name: "Kabir" },
];
const today = "2026-12-29";
const context = { currency: "INR", meId: "z", people, today };
const ask = (kind: ReadRequest["kind"], text: string): ReadRequest => ({
  currency: "INR",
  kind,
  people: people.map(({ name }) => name),
  text,
  today,
});
const sentence = (text: string) => fillFrom(readSentenceByRules(ask("sentence", text)), context);

test("a sentence without a model", () => {
  expect(sentence("Dinner 2400 paid by Sara, split with me and Kabir")).toMatchObject({
    amount: "2400",
    category: "food",
    payer: "s",
    title: "Dinner",
  });
  expect(
    sentence("Dinner 2400 paid by Sara, split with me and Kabir").included?.toSorted(),
  ).toEqual(["k", "s", "z"]);
  expect(sentence("I paid ₹1,250.50 for taxi to the airport yesterday")).toMatchObject({
    amount: "1250.50",
    category: "transport",
    currency: "INR",
    date: "2026-12-28",
    payer: "z",
    title: "Taxi to the airport",
  });
  expect(sentence("Kabir paid 90 euros for museum tickets with Sara")).toMatchObject({
    amount: "90",
    currency: "EUR",
    payer: "k",
    title: "Museum tickets",
  });
  expect(sentence("Lunch 300 paid by Kabir, split with me").included).toEqual(["k", "z"]);
  expect(sentence("Lunch 300 with Kabir").included).toEqual(["z", "k"]);
  // Naming people beats a usual split, such as 60/40.
  expect(sentence("Lunch 300 with Kabir").splitMode).toBe("equal");
  const plain = sentence("groceries 560");
  expect(plain.splitMode).toBeUndefined();
  expect(plain).toMatchObject({ amount: "560", title: "Groceries" });
  expect(plain.included).toBeUndefined();
  expect(plain.payer).toBeUndefined();
});

test("a receipt without a model", () => {
  const text = `CAFE LEELA
GSTIN 29ABCDE1234F1Z5
Date: 24/12/2026 19:45
2 x Masala Dosa 120.00 240.00
Filter Coffee 60.00
Sub Total 300.00
CGST 2.5% 7.50
SGST 2.5% 7.50
Grand Total Rs. 315.00
Cash 500.00
Change 185.00`;
  const draft = fillFrom(readReceiptByRules(ask("receipt", text)), context);
  expect(draft).toMatchObject({
    amount: "315",
    category: "food",
    currency: "INR",
    date: "2026-12-24",
    splitMode: "items",
    title: "CAFE LEELA",
  });
  expect(draft.items?.map(({ amount, name }) => [name, amount])).toEqual([
    ["Masala Dosa", "240"],
    ["Filter Coffee", "60"],
  ]);
});

test("a payment in a UPI app, or a bank's message about it", () => {
  const scans = [
    // Google Pay
    "To Swiggy\n₹1,450\nCompleted\n12 Dec 2026, 8:41 pm\nHDFC Bank 1234\nUPI transaction ID\n612345678901\nTo: SWIGGY\nswiggy@icici\nFrom: ZOYA (HDFC Bank)",
    // Google Pay, when the scan loses the ₹
    "To Swiggy\n1,450\nCompleted\nDec 12, 2026 8:41 pm\nUPI transaction ID\n612345678901",
    // PhonePe
    "Transaction Successful\n08:41 pm on 12 Dec 2026\nPaid to\nSwiggy ₹1,450\nswiggy@ybl\nTransaction ID\nT2612122041123456\nDebited from\nXXXXXX1234 ₹1,450\nUTR: 612345678901",
    // Paytm
    "Paid Successfully\n₹1,450\nRupees One Thousand Four Hundred Fifty Only\nTo: Swiggy\nUPI ID: swiggy@paytm\nFrom: Zoya\nUPI Ref. No: 612345678901\n12 Dec 2026, 08:41 PM",
  ];
  const messages = [
    "Sent Rs.1450.00\nFrom HDFC Bank A/C *1234\nTo Swiggy\nOn 12/12/26\nRef 612345678901\nNot You? Call 18002586161",
    "Dear UPI user A/C X1234 debited by 1450.0 on date 12Dec26 trf to Swiggy Refno 612345678901. If not u? call 1800111109. -SBI",
    "ICICI Bank Acct XX123 debited for Rs 1,450.00 on 12-Dec-26; Swiggy credited. UPI:612345678901.",
    "Rs.1450.00 debited from A/c XX1234 on 12-12-26 to VPA swiggy@icici (UPI Ref No 612345678901)",
  ];
  const read = [
    ...scans.map((text) => readReceiptByRules(ask("receipt", text))),
    ...messages.map((text) => readSentenceByRules(ask("sentence", text))),
  ];
  for (const reading of read) {
    const { amount, date, items, title } = fillFrom(reading, context);
    expect([title, Number(amount), date, items]).toEqual(["Swiggy", 1450, "2026-12-12", undefined]);
  }
});

test("what a scan really makes of a payment screenshot", () => {
  // As read from real screenshots, with other names and numbers.
  const conference =
    "M\nTo City Conference\n8,550\npaper id - 1234. For NETCONF\nPay again\n20 Jul 2026, 10:03pm\nPunjab National Bank\n1234\nUPI transaction ID\n612345678901\nTO: CITY PROJECT AC\nFrom: Z OYA (Punjab National Bank)";
  // The big amount got lost here, and the account's last digits must not take its place.
  const momo =
    "To Asha Momo shop\nmomo\nPay again\n30 Dec 2026,7:03pm\n Punjab National Bank\n1234\n Payment of Z120 completed\nReceiver's bank has confirmed\ndeposit of money to Asha Mom o shop's\nbank account\nUPI reference number\n612345678901";
  const read = (text: string) =>
    fillFrom(readReceiptByRules(ask("receipt", text)), {
      ...context,
      today: "2026-12-31",
    });
  expect(read(conference)).toMatchObject({
    amount: "8550",
    date: "2026-07-20",
    title: "City Conference",
  });
  expect(read(momo)).toMatchObject({ amount: "120", date: "2026-12-30", title: "Asha Momo shop" });
  expect(read(momo.replace("Payment of Z120", "Payment")).amount).toBeUndefined();
  expect(read(conference.replace("8,550", "72,000.00")).amount).toBe("72000");
  expect(read(conference.replace("8,550", "F 2,255.50")).amount).toBe("2255.50");
  expect([conference, momo].map(isMoneyIn)).toEqual([false, false]);
});

test("money that came in is not an expense", () => {
  const incoming = [
    "Transaction Successful\n26 November 2026 at 10:33 AM\nReceived from\n******1234 7,000\nCredited to\nBHIM zoya@upi 7,000\nUTR:612345678901",
    "BHIM - Bharat's Own Payments App\nReceived\nF110.00\nBanking Name\nKABIR\n30th Dec 26,\nCredited account\nPayment transferred from KABIR's account",
    "Your A/c XX1234 is credited with Rs.500.00 on 12-12-26 by UPI Ref 612345678901",
  ];
  const outgoing = [
    "ICICI Bank Acct XX123 debited for Rs 450.00 on 12-Dec-26; Swiggy credited. UPI:612345678901.",
    "Dinner 2400 paid by Sara",
    "CAFE\nTotal 315.00\nPayment received UPI 315.00",
  ];
  expect([...incoming, ...outgoing].map(isMoneyIn)).toEqual([
    true,
    true,
    true,
    false,
    false,
    false,
  ]);
});

test("amounts with Indian grouping, and a date in words", () => {
  expect(sentence("Rent 1,00,000 paid by Kabir")).toMatchObject({ amount: "100000", payer: "k" });
  expect(sentence("Dinner 450 on 12 Dec 2026")).toMatchObject({
    amount: "450",
    date: "2026-12-12",
    title: "Dinner",
  });
  const text = "HOME STORE\nSofa 12,50,300.50\nTotal 12,50,300.50\nPaid by UPI to Home Store";
  expect(fillFrom(readReceiptByRules(ask("receipt", text)), context)).toMatchObject({
    amount: "1250300.50",
    splitMode: "items",
  });
});

test("a model's answer is checked before it reaches the form", () => {
  const reading = parseReading(`\`\`\`json
{"title":"Shop","total":null,"currency":"rupees","date":"2031-01-01","items":[{"name":"Tea","price":"₹ 1,020.50"},{"name":"Offer","price":"-20"},{"name":"Bag","price":"n/a"}],"payer":"Nobody","sharedBy":["me","Stranger"]}
\`\`\``);
  const draft = fillFrom(reading, context);
  expect(draft).toMatchObject({
    amount: "1020.50",
    currency: "INR",
    included: ["z"],
    title: "Shop",
  });
  expect(draft.items).toHaveLength(1);
  expect(draft.date).toBeUndefined();
  expect(draft.payer).toBeUndefined();
  expect(() => parseReading("Sorry, I can’t help")).toThrow();
  expect(() =>
    parseReading(
      '{"title":"","total":null,"currency":null,"date":null,"items":[],"payer":null,"sharedBy":null}',
    ),
  ).toThrow();
});

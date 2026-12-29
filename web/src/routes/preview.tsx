import { createFileRoute, notFound } from "@tanstack/react-router";
import { useState } from "react";

import { AppShell, type Tab } from "@/components/app-shell";
import { BalanceHero } from "@/components/balance-hero";
import { GroupScreen, type GroupView } from "@/components/group-screen";

// Sample data for approving the look. Goes away once the real group screen has a database.
export const Route = createFileRoute("/preview")({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  component: Preview,
});

const you = { id: "m-you", name: "You" };
const ali = { id: "m-ali", name: "Ali" };
const sara = { id: "m-sara", name: "Sara" };
const kabir = { id: "m-kabir", name: "Kabir" };

const group: GroupView = {
  balance: 484_000,
  currency: "INR",
  debts: [
    { amount: 312_500, from: ali, to: { ...you, name: "you" } },
    { amount: 171_500, from: kabir, to: { ...you, name: "you" } },
    { amount: 42_000, from: kabir, to: sara },
  ],
  expenses: [
    {
      amount: 240_000,
      category: "food",
      id: "1",
      month: "December 2026",
      net: 180_000,
      payer: "You",
      title: "Beach shack dinner",
    },
    {
      amount: 96_000,
      category: "transport",
      id: "2",
      month: "December 2026",
      net: -24_000,
      payer: "Sara",
      title: "Scooter rental",
    },
    {
      amount: 1_280_000,
      category: "home",
      id: "3",
      month: "December 2026",
      net: 960_000,
      payer: "You",
      title: "Villa, two nights",
    },
    {
      amount: 58_000,
      category: "groceries",
      id: "4",
      month: "December 2026",
      net: 0,
      payer: "Ali",
      title: "Snacks for the drive",
    },
    {
      amount: 2_528_000,
      category: "travel",
      id: "5",
      month: "November 2026",
      net: -632_000,
      payer: "Kabir",
      title: "Flights",
    },
  ],
  id: "g-goa",
  members: [you, ali, sara, kabir],
  name: "Goa with the gang",
};

function Preview() {
  const [tab, setTab] = useState<Tab>("home");
  return (
    <AppShell active={tab} onAdd={() => {}} onSelect={setTab}>
      <GroupScreen group={group} />
      <div className="mx-auto mt-12 grid max-w-5xl gap-4 px-4 sm:grid-cols-2 sm:px-6">
        <BalanceHero balance={-12_363_250} currency="INR" />
        <BalanceHero balance={0} currency="INR" />
      </div>
    </AppShell>
  );
}

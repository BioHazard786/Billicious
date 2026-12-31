import { FileCsvIcon, UserPlusIcon } from "@phosphor-icons/react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { EntityAvatar } from "@/components/entity-avatar";
import { useCurrentGroup } from "@/components/group-context";
import { useLeave } from "@/components/overlay";
import { BackBar, Page } from "@/components/page";
import { Receipt } from "@/components/receipt";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { describeError } from "@/lib/api";
import { importId, importedExpense, readSplitwise } from "@/lib/csv";
import { today } from "@/lib/dates";
import { crossRate } from "@/lib/draft";
import { currencyDigits, formatMoney } from "@/lib/money/format";
import { convert } from "@/lib/money/split";
import { MAX_OPS, type ExpenseData } from "@/lib/ops";
import { loadRates } from "@/lib/rates";
import { showDate } from "@/lib/show-date";
import { addExpenses, addMember } from "@/lib/store/actions";
import { useStore } from "@/lib/store/hooks";

export const Route = createFileRoute("/_app/_tabs/groups/$groupId/import")({
  component: Import,
});

const NEW = "new";
const count = (rows: number) => (rows === 1 ? "1 expense" : `${rows} expenses`);

function Import() {
  const store = useStore();
  const navigate = useNavigate();
  const { active, expenses, group } = useCurrentGroup();
  const leave = useLeave({ params: { groupId: group.id }, to: "/groups/$groupId/settings" });
  const [file, setFile] = useState<
    NonNullable<ReturnType<typeof readSplitwise>> & { fileName: string }
  >();
  /** Column by column: a member's id, or "new". */
  const [matches, setMatches] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const open = async (picked: File | undefined) => {
    setFailure("");
    setFile(undefined);
    if (!picked) return;
    const read = readSplitwise(await picked.text(), group.categories);
    if (!read) {
      setFailure(
        "That isn’t a Splitwise group export. On Splitwise, open the group and pick “Export as spreadsheet”.",
      );
      return;
    }
    const used = new Set<string>();
    setMatches(
      read.names.map((name) => {
        const [first = ""] = name.toLowerCase().split(" ");
        const free = active.filter((member) => !used.has(member.id));
        const match =
          free.find((member) => member.name.toLowerCase() === name.toLowerCase()) ??
          free.find((member) => member.name.toLowerCase().split(" ")[0] === first);
        if (match) used.add(match.id);
        return match?.id ?? NEW;
      }),
    );
    setFile({ ...read, fileName: picked.name });
  };

  const chosen = matches.filter((match) => match !== NEW);
  const hasRepeat = new Set(chosen).size !== chosen.length;
  const foreign = [
    ...new Set(file?.rows.map((row) => row.currency).filter((code) => code !== group.currency)),
  ];

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setFailure("");
    try {
      // shortcut: today's rate for every old foreign expense, until someone needs the rate of each day.
      const day = foreign.length > 0 ? await loadRates(today()) : null;
      const rates = Object.fromEntries(
        foreign.map((code) => [code, day && crossRate(day.rates, code, group.currency)]),
      );
      const missing = foreign.find((code) => !rates[code]);
      if (missing) {
        setFailure(`There is no exchange rate for ${missing} right now.`);
        setBusy(false);
        return;
      }

      const ids: string[] = [];
      for (const [column, match] of matches.entries()) {
        ids.push(
          match === NEW
            ? await addMember(store, group.id, { name: file.names[column] || "Someone" })
            : match,
        );
      }
      // If a later step fails, trying again must not add the same people twice.
      setMatches(ids);

      const seen = new Map<string, number>();
      const rows: { data: ExpenseData; id: string }[] = [];
      for (const row of file.rows) {
        const same = JSON.stringify(row);
        const occurrence = seen.get(same) ?? 0;
        seen.set(same, occurrence + 1);
        const rate = rates[row.currency];
        const groupAmount = rate
          ? Math.max(
              1,
              convert(
                row.amount,
                rate,
                currencyDigits(row.currency),
                currencyDigits(group.currency),
              ),
            )
          : row.amount;
        rows.push({
          data: importedExpense(row, ids, groupAmount),
          id: await importId(group.id, row, occurrence),
        });
      }
      const known = new Set(expenses.map((expense) => expense.id));
      const fresh = rows.filter((row) => !known.has(row.id));
      for (let at = 0; at < fresh.length; at += MAX_OPS) {
        await addExpenses(store, group.id, fresh.slice(at, at + MAX_OPS));
      }
      toast.add({
        title:
          fresh.length === 0
            ? "Everything in that file is already here"
            : `${fresh.length} added${fresh.length < rows.length ? `, ${rows.length - fresh.length} were already here` : ""}`,
        type: "success",
      });
      await navigate({ params: { groupId: group.id }, replace: true, to: "/groups/$groupId" });
    } catch (error) {
      setFailure(describeError(error));
      setBusy(false);
    }
  };

  return (
    <Page narrow>
      <BackBar isForm leave={leave} title="Import from Splitwise" />
      <div className="flex flex-col gap-8 pb-8">
        {/* The input covers the area, so a file can also be dropped on it. */}
        <div className="relative flex items-center gap-4 rounded-3xl border-2 border-dashed border-input p-5 has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground">
            <FileCsvIcon className="size-6" />
          </span>
          <span className="min-w-0 flex-1">
            <label className="block truncate font-semibold" htmlFor="file">
              {file ? file.fileName : "Pick the CSV file"}
            </label>
            <span className="text-sm text-muted-foreground">
              {file
                ? "Pick a different one"
                : "On Splitwise, open the group and pick “Export as spreadsheet”."}
            </span>
          </span>
          <input
            accept=".csv,text/csv"
            className="absolute inset-0 cursor-pointer opacity-0"
            id="file"
            onChange={(event) => void open(event.currentTarget.files?.[0])}
            type="file"
          />
        </div>
        {failure ? (
          <Alert variant="destructive">
            <AlertTitle>{failure}</AlertTitle>
          </Alert>
        ) : null}
        {file ? (
          <>
            <section>
              <h2 className="text-xl font-semibold tracking-tight">Who is who?</h2>
              <p className="mt-1 text-muted-foreground">
                Match the names in the file to the people in this group.
              </p>
              <ul className="mt-3">
                {file.names.map((name, column) => {
                  const match = active.find(({ id }) => id === matches[column]);
                  return (
                    // Columns never move.
                    // eslint-disable-next-line react/no-array-index-key
                    <li className="flex min-h-16 items-center gap-3" key={column}>
                      {match ? (
                        <EntityAvatar
                          className="size-11"
                          id={match.userId ?? match.id}
                          image={match.image}
                        />
                      ) : (
                        <span className="grid size-11 shrink-0 place-items-center rounded-full border border-input">
                          <UserPlusIcon className="size-5" />
                        </span>
                      )}
                      <label
                        className="min-w-0 flex-1 font-medium break-words"
                        htmlFor={`match-${column}`}
                      >
                        {name}
                      </label>
                      <NativeSelect
                        className="w-36 shrink-0 sm:w-40"
                        id={`match-${column}`}
                        onChange={(event) =>
                          setMatches(matches.with(column, event.currentTarget.value))
                        }
                        value={matches[column]}
                      >
                        <NativeSelectOption value={NEW}>New person</NativeSelectOption>
                        {active.map((member) => (
                          <NativeSelectOption key={member.id} value={member.id}>
                            {member.name}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                    </li>
                  );
                })}
              </ul>
              {hasRepeat ? (
                <p className="mt-3 text-sm font-medium text-destructive" role="status">
                  Two names point to the same person.
                </p>
              ) : null}
            </section>
            <Receipt>
              <h2 className="mb-4 text-xl font-semibold tracking-tight">
                {count(file.rows.length)} in the file
              </h2>
              {file.rows.slice(0, 3).map((row, index) => (
                <div
                  className="flex items-center gap-3 border-t border-dashed border-input/60 py-3"
                  // eslint-disable-next-line react/no-array-index-key
                  key={index}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{row.title}</span>
                    <span className="text-sm text-muted-foreground">{showDate(row.date)}</span>
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatMoney(row.amount, row.currency)}
                  </span>
                </div>
              ))}
              {file.rows.length > 3 ? (
                <p className="border-t border-dashed border-input/60 py-3 text-muted-foreground">
                  and {file.rows.length - 3} more
                </p>
              ) : null}
              <p className="border-t border-dashed border-input/60 pt-4 text-sm text-muted-foreground">
                Balances come across exactly. The file doesn’t say who paid when several people did,
                so that part is estimated.
                {foreign.length > 0
                  ? ` ${foreign.join(", ")} amounts are converted at today’s rate.`
                  : ""}
                {file.skipped > 0
                  ? ` ${file.skipped === 1 ? "1 row" : `${file.skipped} rows`} couldn’t be read and will be left out.`
                  : ""}
              </p>
            </Receipt>
            <Button disabled={busy || hasRepeat || file.rows.length === 0} onClick={run} size="lg">
              {busy ? <Spinner data-icon="inline-start" /> : null}
              Import {count(file.rows.length)}
            </Button>
          </>
        ) : null}
      </div>
    </Page>
  );
}

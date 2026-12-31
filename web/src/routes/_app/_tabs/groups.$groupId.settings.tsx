import {
  ArrowsClockwiseIcon,
  ClockCounterClockwiseIcon,
  DownloadSimpleIcon,
  EyeIcon,
  EyeSlashIcon,
  PlusIcon,
  ShareNetworkIcon,
  SignOutIcon,
  TrashIcon,
  UploadSimpleIcon,
  UserMinusIcon,
  UserPlusIcon,
} from "@phosphor-icons/react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";

import { ActionRow, actionRow } from "@/components/action-row";
import { ConfirmButton } from "@/components/confirm-button";
import { EntityAvatar } from "@/components/entity-avatar";
import { CategoryCircle } from "@/components/category-circle";
import { CategoryForm } from "@/components/category-form";
import { useCurrentGroup } from "@/components/group-context";
import { AddPeople, placeStatus } from "@/components/invite-people";
import { OverlayBar, OverlayFrame, useClose, useLeave } from "@/components/overlay";
import { BackBar, Page } from "@/components/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { lookOf, type OwnCategory } from "@/lib/categories";
import { describeError } from "@/lib/api";
import type { Budget } from "@/lib/budget";
import { useConfig } from "@/lib/config";
import { exportCsv } from "@/lib/csv";
import { currencyDigits, formatMoney } from "@/lib/money/format";
import { parseUnits, unitsToText } from "@/lib/money/parse";
import { saveFile, shareInvite, shareView } from "@/lib/share";
import { showDate } from "@/lib/show-date";
import {
  deleteRule,
  muteGroup,
  removeCategory,
  renameMember,
  updateGroup,
} from "@/lib/store/actions";
import { isWaiting, useStore } from "@/lib/store/hooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/_tabs/groups/$groupId/settings")({
  component: Settings,
});

const REPEATS = { monthly: "Every month", weekly: "Every week", yearly: "Every year" };

const Section = ({ children, title }: { children: ReactNode; title: string }) => (
  <section className="mt-9 first-of-type:mt-0">
    <h2 className="mb-3 text-xl font-semibold tracking-tight">{title}</h2>
    {children}
  </section>
);

/** A text box that saves when you leave it or press Enter. */
const InlineName = ({
  className,
  label,
  name,
  onSave,
}: {
  className?: string;
  label: string;
  name: string;
  onSave: (name: string) => Promise<unknown>;
}) => (
  <Input
    aria-label={label}
    className={cn("font-semibold", className)}
    defaultValue={name}
    // Shows a rename from someone else, since the box keeps its own text.
    key={name}
    maxLength={80}
    onBlur={(event) => {
      const box = event.currentTarget;
      const next = box.value.trim();
      if (!next || next === name) {
        box.value = name;
        return;
      }
      onSave(next).catch((error: unknown) => {
        box.value = name;
        toast.add({ title: describeError(error), type: "error" });
      });
    }}
    onKeyDown={(event) => {
      if (event.key === "Enter") event.currentTarget.blur();
    }}
  />
);

/** Saves when you leave it, press Enter or pick another period. Empty means no budget. */
const BudgetField = ({
  budget,
  currency,
  onSave,
}: {
  budget: Budget | null;
  currency: string;
  onSave: (budget: Budget | null) => void;
}) => {
  const digits = currencyDigits(currency);
  const saved = budget ? unitsToText(budget.amount, digits) : "";
  const [text, setText] = useState(saved);
  const [period, setPeriod] = useState<Budget["period"]>(budget?.period ?? "month");
  // Shows a change from someone else. A new key would do too, but close the menu right after typing.
  const [seen, setSeen] = useState(budget);
  if (seen?.amount !== budget?.amount || seen?.period !== budget?.period) {
    setSeen(budget);
    setText(saved);
    if (budget) setPeriod(budget.period);
  }
  const save = (next: Budget["period"]) => {
    const amount = parseUnits(text, digits);
    if (text.trim() !== "" && amount === null) {
      setText(saved);
      return;
    }
    const made = amount ? { amount, period: next } : null;
    if (made?.amount !== budget?.amount || (made && made.period !== budget?.period)) onSave(made);
  };

  return (
    <Field>
      <div className="flex gap-2">
        <InputGroup className="flex-1">
          <InputGroupAddon>{currency}</InputGroupAddon>
          <InputGroupInput
            aria-describedby="budget-hint"
            aria-label="Budget"
            className="tabular-nums"
            inputMode="decimal"
            onBlur={() => save(period)}
            onChange={(event) => setText(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
            placeholder="No budget"
            value={text}
          />
        </InputGroup>
        <NativeSelect
          aria-label="Budget for"
          className="w-36 shrink-0"
          onChange={(event) => {
            const next = event.currentTarget.value as Budget["period"];
            setPeriod(next);
            save(next);
          }}
          value={period}
        >
          <NativeSelectOption value="month">a month</NativeSelectOption>
          <NativeSelectOption value="total">in total</NativeSelectOption>
        </NativeSelect>
      </div>
      <FieldDescription id="budget-hint">
        For the whole group. Everyone hears when 80% is spent, and when it’s used up.
      </FieldDescription>
    </Field>
  );
};

const EditCategory = ({ before }: { before?: OwnCategory }) => {
  const close = useClose();
  return (
    <>
      <OverlayBar title={before ? "Edit category" : "New category"} />
      <CategoryForm before={before} onSaved={close} />
    </>
  );
};

/** The categories this group made. Everyone in it may change them. */
const OwnCategories = () => {
  const store = useStore();
  const { group } = useCurrentGroup();
  const [open, setOpen] = useState<OwnCategory | "new" | null>(null);

  return (
    <Section title="Categories">
      <ul>
        {group.categories
          .filter(({ hidden }) => !hidden)
          .map((one) => (
            <li className="flex items-center gap-2" key={one.id}>
              <button
                className="flex min-h-18 min-w-0 flex-1 items-center gap-4 rounded-2xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => setOpen(one)}
                type="button"
              >
                <CategoryCircle look={{ color: one.color, icon: one.icon, label: one.name }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{one.name}</span>
                  {one.parent ? (
                    <span className="block truncate text-sm text-muted-foreground">
                      In {lookOf({ category: one.parent, sub: "" }, group.categories).label}
                    </span>
                  ) : null}
                </span>
              </button>
              <ConfirmButton
                action="Remove"
                aria-label={`Remove ${one.name}`}
                description="It can’t be picked any more. Expenses that have it keep it."
                onConfirm={() => removeCategory(store, group.id, one.id)}
                size="icon-sm"
                title={`Remove “${one.name}”?`}
                variant="ghost"
              >
                <TrashIcon />
              </ConfirmButton>
            </li>
          ))}
      </ul>
      <div className="-mx-2">
        <Button className={actionRow} onClick={() => setOpen("new")} variant="ghost">
          <ActionRow
            description="With a name, a color and an icon you pick. Everyone here can use it."
            icon={PlusIcon}
            title="New category"
          />
        </Button>
      </div>
      {open ? (
        <OverlayFrame isSmall onClosed={() => setOpen(null)}>
          <EditCategory before={open === "new" ? undefined : open} />
        </OverlayFrame>
      ) : null}
    </Section>
  );
};

function Settings() {
  const store = useStore();
  const { push } = useConfig();
  const navigate = useNavigate();
  const { active, expenses, group, me, members, rules } = useCurrentGroup();
  const leave = useLeave({ params: { groupId: group.id }, to: "/groups/$groupId" });
  // Someone who left and was asked back is no longer among the active ones.
  const people = [
    ...active,
    ...[...members.values()].filter((member) => member.leftAt !== null && isWaiting(member)),
  ];
  const isOwner = group.ownerId === store.user.id;
  const params = { groupId: group.id };
  const fail = (error: unknown) => toast.add({ title: describeError(error), type: "error" });

  const download = () =>
    saveFile(
      new Blob([`\uFEFF${exportCsv(expenses, [...members.values()], group.categories)}`], {
        type: "text/csv",
      }),
      `${group.name.replaceAll(/[^\p{L}\p{N}]+/gu, "-")}.csv`,
    );

  const nameOf = (id: string) => (id === me.id ? "You" : (members.get(id)?.name ?? "Someone"));
  const describeSplit = ({ mode, weights }: NonNullable<typeof group.defaultSplit>) => {
    if (mode === "equal") return `Equally: ${Object.keys(weights).map(nameOf).join(", ")}`;
    return Object.entries(weights)
      .map(([id, part]) =>
        mode === "percent"
          ? `${nameOf(id)} ${unitsToText(part, 2)}%`
          : `${nameOf(id)} ${unitsToText(part, 2)}`,
      )
      .join(", ");
  };

  const removeMember = (id: string) => store.changeNow(group.id, [{ id, type: "member.remove" }]);

  return (
    <Page narrow>
      <BackBar leave={leave} title="Settings" />
      {group.direct ? null : (
        <Section title="Group name">
          <InlineName
            label="Group name"
            name={group.name}
            onSave={(name) => updateGroup(store, group.id, { name })}
          />
        </Section>
      )}

      <Section title="People">
        <ul>
          {people.map((member) => (
            <li className="flex min-h-18 items-center gap-4" key={member.id}>
              <EntityAvatar
                className="size-12"
                id={member.userId ?? member.id}
                image={member.image}
              />
              <div className="min-w-0 flex-1">
                {member.userId ? (
                  <p className="truncate font-semibold">
                    {member.name}
                    {member.id === me.id ? " (you)" : ""}
                  </p>
                ) : (
                  <InlineName
                    // Looks like the other names until you point at it.
                    className="-ml-2 h-10 border-transparent px-2 hover:bg-muted dark:bg-transparent"
                    label={`Name of ${member.name}`}
                    name={member.name}
                    onSave={(name) => renameMember(store, group.id, member.id, name)}
                  />
                )}
              </div>
              <span className="shrink-0 text-sm text-muted-foreground">
                {member.userId === null || member.leftAt !== null
                  ? placeStatus(member)
                  : member.userId === group.ownerId
                    ? "owner"
                    : null}
              </span>
              {member.userId === null || member.leftAt !== null ? (
                <Link
                  aria-label={
                    isWaiting(member) ? `Invite to ${member.name}` : `Invite ${member.name}`
                  }
                  className={buttonVariants({ size: "icon-sm", variant: "ghost" })}
                  search={{ open: "invite", place: member.id }}
                  to="."
                >
                  <UserPlusIcon />
                </Link>
              ) : null}
              {group.direct ||
              member.leftAt !== null ||
              member.id === me.id ||
              (member.userId && !isOwner) ? null : (
                <ConfirmButton
                  action="Remove"
                  aria-label={`Remove ${member.name}`}
                  description="Their past expenses stay. They must be settled up first."
                  onConfirm={() => removeMember(member.id)}
                  size="icon-sm"
                  title={`Remove ${member.name}?`}
                  variant="ghost"
                >
                  <UserMinusIcon />
                </ConfirmButton>
              )}
            </li>
          ))}
        </ul>
        {group.direct ? null : (
          <div className="mt-3">
            <AddPeople />
          </div>
        )}
      </Section>

      <Section title="Invite link">
        <div className="-mx-2">
          <Button
            className={actionRow}
            disabled={!group.inviteToken}
            onClick={() => shareInvite(group.inviteToken, group.name)}
            variant="ghost"
          >
            <ActionRow
              description={`Anyone with it can join${group.direct ? " as your friend here" : ""} and claim a name that hasn’t joined yet.`}
              icon={ShareNetworkIcon}
              title="Share the link"
            />
          </Button>
          {isOwner ? (
            <ConfirmButton
              action="Make a new link"
              className={actionRow}
              description="The old link stops working. People who already joined stay."
              onConfirm={() => store.changeNow(group.id, [{ type: "group.resetInvite" }])}
              title="Replace the invite link?"
              variant="ghost"
            >
              <ActionRow
                description="The old one stops working."
                icon={ArrowsClockwiseIcon}
                title="Make a new link"
              />
            </ConfirmButton>
          ) : null}
        </div>
      </Section>

      {group.direct || !(isOwner || group.viewToken) ? null : (
        <Section title="View-only link">
          <div className="-mx-2">
            {group.viewToken ? (
              <Button
                className={actionRow}
                onClick={() => shareView(group.viewToken ?? "", group.name)}
                variant="ghost"
              >
                <ActionRow
                  description="Anyone with it sees names, balances and expenses, without an account."
                  icon={ShareNetworkIcon}
                  title="Share the link"
                />
              </Button>
            ) : (
              <ConfirmButton
                action="Make the link"
                className={actionRow}
                description="Anyone who has it sees everyone’s name, balances and expenses, without an account. They can’t change anything, and photos, notes and comments stay hidden."
                onConfirm={() => store.changeNow(group.id, [{ on: true, type: "group.view" }])}
                title="Let anyone with a link look?"
                variant="ghost"
              >
                <ActionRow
                  description="For people without an account. They can only look."
                  icon={EyeIcon}
                  title="Make a link"
                />
              </ConfirmButton>
            )}
            {isOwner && group.viewToken ? (
              <ConfirmButton
                action="Turn it off"
                className={actionRow}
                description="Everyone who has it stops seeing the group. A new link will be a different one."
                onConfirm={() => store.changeNow(group.id, [{ on: false, type: "group.view" }])}
                title="Turn off the view-only link?"
                variant="ghost"
              >
                <ActionRow
                  description="It stops working at once."
                  icon={EyeSlashIcon}
                  title="Turn it off"
                />
              </ConfirmButton>
            ) : null}
          </div>
        </Section>
      )}

      {group.direct ? null : (
        <Section title="Balances">
          <Field className="rounded-3xl bg-card p-4" orientation="horizontal">
            <FieldContent>
              <FieldLabel className="text-base font-semibold" htmlFor="simplify">
                Use the fewest payments
              </FieldLabel>
              <FieldDescription id="simplify-hint">
                Someone may pay a person they never borrowed from. Totals stay the same.
              </FieldDescription>
            </FieldContent>
            <Switch
              aria-describedby="simplify-hint"
              checked={group.simplify}
              id="simplify"
              onCheckedChange={(simplify) =>
                void updateGroup(store, group.id, { simplify }).catch(fail)
              }
            />
          </Field>
        </Section>
      )}

      <Section title="Budget">
        <BudgetField
          budget={group.budget}
          currency={group.currency}
          onSave={(budget) => void updateGroup(store, group.id, { budget }).catch(fail)}
        />
      </Section>

      <OwnCategories />

      {group.defaultSplit ? (
        <Section title="Usual split">
          <div className="flex items-center gap-4 rounded-3xl bg-card p-4">
            <p className="min-w-0 flex-1 break-words">{describeSplit(group.defaultSplit)}</p>
            <Button
              onClick={() => void updateGroup(store, group.id, { defaultSplit: null }).catch(fail)}
              size="sm"
              variant="secondary"
            >
              Clear
            </Button>
          </div>
        </Section>
      ) : null}

      {push ? (
        <Section title="Notifications">
          <Field className="rounded-3xl bg-card p-4" orientation="horizontal">
            <FieldContent>
              <FieldLabel className="text-base font-semibold" htmlFor="mute">
                Mute {group.direct ? "this tab" : "this group"}
              </FieldLabel>
              <FieldDescription id="mute-hint">
                Only for you, and nobody is told. Reminders to pay still arrive.
              </FieldDescription>
            </FieldContent>
            <Switch
              aria-describedby="mute-hint"
              checked={me.muted}
              id="mute"
              onCheckedChange={(muted) => void muteGroup(store, group.id, me.id, muted).catch(fail)}
            />
          </Field>
        </Section>
      ) : null}

      {rules.length > 0 ? (
        <Section title="Repeating">
          <ul className="flex flex-col gap-2">
            {rules.map((rule) => (
              <li className="flex items-center gap-2 rounded-3xl bg-card p-4" key={rule.id}>
                <Link
                  className="flex min-w-0 flex-1 items-center gap-4 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  params={{ groupId: group.id, ruleId: rule.id }}
                  to="/groups/$groupId/repeating/$ruleId"
                >
                  <CategoryCircle look={lookOf(rule, group.categories)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{rule.title}</span>
                    <span className="block text-sm text-muted-foreground">
                      {REPEATS[rule.frequency]}, next {showDate(rule.nextDate)}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatMoney(rule.amount, rule.currency)}
                  </span>
                </Link>
                <ConfirmButton
                  action="Stop"
                  aria-label={`Stop repeating ${rule.title}`}
                  description="No more are added. The ones already there stay."
                  onConfirm={() => deleteRule(store, rule)}
                  size="icon-sm"
                  title={`Stop repeating “${rule.title}”?`}
                  variant="ghost"
                >
                  <TrashIcon />
                </ConfirmButton>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section title="Expenses">
        <div className="-mx-2">
          <Link className={actionRow} search={{ open: "deleted" }} to=".">
            <ActionRow
              description="See what was deleted, and bring it back."
              icon={ClockCounterClockwiseIcon}
              title="Recently deleted"
            />
          </Link>
          <Link className={actionRow} params={params} to="/groups/$groupId/import">
            <ActionRow
              description="Bring in a file exported there."
              icon={UploadSimpleIcon}
              title="Import from Splitwise"
            />
          </Link>
          <Button
            className={actionRow}
            disabled={expenses.length === 0}
            onClick={download}
            variant="ghost"
          >
            <ActionRow
              description="Every expense and payment, as a CSV file."
              icon={DownloadSimpleIcon}
              title="Export"
            />
          </Button>
        </div>
      </Section>

      <Separator className="mt-12 mb-6" />
      <div className="flex flex-wrap gap-2">
        <ConfirmButton
          action="Leave"
          description="You must be settled up first. The invite link lets you come back."
          onConfirm={async () => {
            await removeMember(me.id);
            await navigate({ replace: true, to: "/" });
          }}
          title="Leave this group?"
          variant="outline"
        >
          <SignOutIcon data-icon="inline-start" weight="bold" />
          Leave
        </ConfirmButton>
        {isOwner ? (
          <ConfirmButton
            action="Delete for everyone"
            description="All its expenses and balances disappear for everyone. This can’t be undone."
            onConfirm={async () => {
              await store.changeNow(group.id, [{ type: "group.delete" }]);
              await navigate({ replace: true, to: "/" });
            }}
            title={`Delete “${group.name}”?`}
            variant="destructive"
          >
            <TrashIcon data-icon="inline-start" weight="bold" />
            Delete group
          </ConfirmButton>
        ) : null}
      </div>
    </Page>
  );
}

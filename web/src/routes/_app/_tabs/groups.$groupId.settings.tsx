import {
  ArrowsClockwiseIcon,
  ClockCounterClockwiseIcon,
  DownloadSimpleIcon,
  ShareNetworkIcon,
  SignOutIcon,
  TrashIcon,
  UploadSimpleIcon,
  UserMinusIcon,
  UserPlusIcon,
} from "@phosphor-icons/react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { ActionRow, actionRow } from "@/components/action-row";
import { ConfirmButton } from "@/components/confirm-button";
import { EntityAvatar } from "@/components/entity-avatar";
import { CategoryCircle } from "@/components/expense-row";
import { useCurrentGroup } from "@/components/group-context";
import { AddPeople, placeStatus } from "@/components/invite-people";
import { useLeave } from "@/components/overlay";
import { BackBar, Page } from "@/components/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { describeError } from "@/lib/api";
import { exportCsv } from "@/lib/csv";
import { formatMoney } from "@/lib/money/format";
import { shareInvite } from "@/lib/share";
import { showDate } from "@/lib/show-date";
import { deleteRule, renameMember, updateGroup } from "@/lib/store/actions";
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

function Settings() {
  const store = useStore();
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

  const download = () => {
    const url = URL.createObjectURL(
      new Blob([`\uFEFF${exportCsv(expenses, [...members.values()])}`], { type: "text/csv" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${group.name.replaceAll(/[^\p{L}\p{N}]+/gu, "-")}.csv`;
    link.click();
    URL.revokeObjectURL(url);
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
                  <CategoryCircle category={rule.category} />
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

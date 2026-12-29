import { Link } from "@tanstack/react-router";

import { useCurrentGroup } from "@/components/group-context";
import { CardCat } from "@/components/card-cat";
import Cool from "@/components/cats/cool";
import Grimacing from "@/components/cats/grimacing";
import Pleading from "@/components/cats/pleading";
import Thrilled from "@/components/cats/thrilled";
import Waving from "@/components/cats/waving";
import { EntityAvatar } from "@/components/entity-avatar";
import { nameIn } from "@/components/expense-row";
import { FitAmount } from "@/components/fit-amount";
import { AvatarGroup } from "@/components/ui/avatar";
import { Item, ItemContent, ItemGroup, ItemMedia } from "@/components/ui/item";
import { formatMoney } from "@/lib/money/format";
import type { GroupData } from "@/lib/store/hooks";
import { cn } from "@/lib/utils";

/** They take turns when there are several blocks. */
const PAYING = [Pleading, Grimacing];
const PAID = [Thrilled, Waving, Cool];

/** Who should pay whom to be even, yours first. Each one opens as a payment, ready to save. */
export const DebtList = ({
  replace,
}: {
  /** For inside an overlay. */
  replace?: boolean;
}) => {
  const { debts, me } = useCurrentGroup();
  const [mine, others] = [true, false].map((isMine) =>
    debts.filter(({ from, to }) => (from === me.id || to === me.id) === isMine),
  );
  return (
    <div className="flex flex-col gap-6">
      {mine?.length ? (
        <ItemGroup>
          {mine.map((debt, index) => (
            <OwnDebt debt={debt} index={index} key={debt.from + debt.to} replace={replace} />
          ))}
        </ItemGroup>
      ) : null}
      {others?.length ? (
        <section>
          <h3 className="mb-3 text-sm font-medium text-muted-foreground">Between others</h3>
          <Debts debts={others} replace={replace} />
        </section>
      ) : null}
    </div>
  );
};

/** Yours is a block in the group's color: the other way around when you are the one paying. */
const OwnDebt = ({
  debt: { amount, from, to },
  index,
  replace,
}: {
  debt: GroupData["debts"][number];
  index: number;
  replace?: boolean;
}) => {
  const { group, me, members } = useCurrentGroup();
  const isPaying = from === me.id;
  const other = members.get(isPaying ? to : from);
  const cats = isPaying ? PAYING : PAID;
  return (
    <li className="pt-14">
      <Item
        className={cn(
          "relative flex-col flex-nowrap items-stretch gap-5 p-5 [a]:hover:bg-[color-mix(in_oklab,var(--surface),currentColor_8%)]",
          isPaying ? "tone-flip" : "tone",
        )}
        render={
          <Link
            params={{ groupId: group.id }}
            replace={replace}
            search={{ amount, from, to }}
            to="/groups/$groupId/settle"
          />
        }
      >
        <CardCat cat={cats[index % cats.length] ?? Thrilled} className="h-16" />
        <span className="flex items-center gap-3">
          <EntityAvatar
            className="size-11 ring-2 ring-background"
            id={other?.userId ?? other?.id ?? ""}
            image={other?.image}
          />
          <span className="min-w-0 flex-1 text-lg font-semibold break-words">
            {isPaying ? `You pay ${other?.name}` : `${other?.name} pays you`}
          </span>
        </span>
        <span className="@container">
          <FitAmount size={2.75}>{formatMoney(amount, group.currency)}</FitAmount>
        </span>
      </Item>
    </li>
  );
};

const Debts = ({ debts, replace }: Pick<GroupData, "debts"> & { replace?: boolean }) => {
  const { group, me, members } = useCurrentGroup();
  return (
    <ItemGroup>
      {debts.map(({ amount, from, to }) => (
        <li key={from + to}>
          <Item
            className="gap-3"
            render={
              <Link
                params={{ groupId: group.id }}
                replace={replace}
                search={{ amount, from, to }}
                to="/groups/$groupId/settle"
              />
            }
            variant="muted"
          >
            <ItemMedia>
              <AvatarGroup>
                {[from, to].map((id) => (
                  <EntityAvatar
                    className="size-9"
                    id={members.get(id)?.userId ?? id}
                    image={members.get(id)?.image}
                    key={id}
                  />
                ))}
              </AvatarGroup>
            </ItemMedia>
            <ItemContent>
              <span>
                <span className="font-semibold">{nameIn(members, from, me.id)}</span>{" "}
                {from === me.id ? "pay" : "pays"}{" "}
                <span className="font-semibold">{nameIn(members, to, me.id, "you")}</span>
              </span>
            </ItemContent>
            <span className="text-base font-semibold tabular-nums">
              {formatMoney(amount, group.currency)}
            </span>
          </Item>
        </li>
      ))}
    </ItemGroup>
  );
};

import { Link } from "@tanstack/react-router";

import { useCurrentGroup } from "@/components/group-context";
import { EntityAvatar } from "@/components/entity-avatar";
import { nameIn } from "@/components/expense-row";
import { AvatarGroup } from "@/components/ui/avatar";
import { Item, ItemContent, ItemGroup, ItemMedia } from "@/components/ui/item";
import { formatMoney } from "@/lib/money/format";
import type { GroupData } from "@/lib/store/hooks";

/** Who should pay whom to be even, yours first. Each one opens as a payment, ready to save. */
export const DebtList = () => {
  const { debts, me } = useCurrentGroup();
  const [mine, others] = [true, false].map((isMine) =>
    debts.filter(({ from, to }) => (from === me.id || to === me.id) === isMine),
  );
  return (
    <div className="flex flex-col gap-6">
      {mine?.length ? <Debts debts={mine} /> : null}
      {others?.length ? (
        <section>
          <h3 className="mb-3 text-sm font-medium text-muted-foreground">Between others</h3>
          <Debts debts={others} />
        </section>
      ) : null}
    </div>
  );
};

const Debts = ({ debts }: Pick<GroupData, "debts">) => {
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

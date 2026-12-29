import { Link } from "@tanstack/react-router";

import { useCurrentGroup } from "@/components/group-context";
import { EntityAvatar } from "@/components/entity-avatar";
import { nameIn } from "@/components/expense-row";
import { AvatarGroup } from "@/components/ui/avatar";
import { formatMoney } from "@/lib/money/format";

/** Who should pay whom to be even. Each one opens as a payment, ready to save. */
export const DebtList = () => {
  const { debts, group, me, members } = useCurrentGroup();
  return (
    <ul className="flex flex-col gap-2">
      {debts.map(({ amount, from, to }) => (
        <li key={from + to}>
          <Link
            className="flex items-center gap-3 rounded-3xl bg-card p-4 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
            params={{ groupId: group.id }}
            search={{ amount, from, to }}
            to="/groups/$groupId/settle"
          >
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
            <span className="min-w-0 flex-1 text-sm">
              <span className="font-semibold">{nameIn(members, from, me.id)}</span>{" "}
              {from === me.id ? "pay" : "pays"}{" "}
              <span className="font-semibold">{nameIn(members, to, me.id, "you")}</span>
            </span>
            <span className="font-semibold tabular-nums">
              {formatMoney(amount, group.currency)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
};

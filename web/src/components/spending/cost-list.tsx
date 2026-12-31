import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import type { Cost } from "@/lib/spending";

const FIRST = 20;

/** The expenses behind a day or a category, the latest first. A long list waits to be asked for. */
export const CostList = ({
  costs,
  showCost,
}: {
  costs: Cost[];
  showCost: (cost: Cost) => ReactNode;
}) => {
  const [isAll, setIsAll] = useState(false);
  return (
    <>
      <ul>
        {(isAll ? costs : costs.slice(0, FIRST)).map((cost) => (
          <li key={cost.id}>{showCost(cost)}</li>
        ))}
      </ul>
      {!isAll && costs.length > FIRST ? (
        <Button className="mt-2" onClick={() => setIsAll(true)} size="sm" variant="secondary">
          Show {costs.length - FIRST} more
        </Button>
      ) : null}
    </>
  );
};

import Sipping from "@/components/cats/sipping";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";

export const NoSpending = () => (
  <Empty className="py-16">
    <EmptyHeader>
      <EmptyMedia>
        <Sipping className="h-40 text-forest dark:text-lime" />
      </EmptyMedia>
      <EmptyDescription>Add an expense to see where the money goes.</EmptyDescription>
    </EmptyHeader>
  </Empty>
);

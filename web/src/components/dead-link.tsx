import { Link } from "@tanstack/react-router";

import Stop from "@/components/cats/stop";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

/** The whole page, for a link that no longer opens anything. */
export const DeadLink = ({ description, title }: { description: string; title: string }) => (
  <main className="flex min-h-dvh">
    <Empty>
      <EmptyHeader>
        <EmptyMedia>
          <Stop className="h-48 text-forest dark:text-lime" />
        </EmptyMedia>
        <EmptyTitle>
          <h1 className="type-display text-5xl">{title}</h1>
        </EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link className={buttonVariants({ size: "lg" })} to="/">
          Go home
        </Link>
      </EmptyContent>
    </Empty>
  </main>
);

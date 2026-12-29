import { createFileRoute } from "@tanstack/react-router";

import { ActivityList } from "@/components/activity-list";
import NoContent from "@/components/cats/no-content";
import { Page, PageTitle } from "@/components/page";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { useSummaries } from "@/lib/store/hooks";

export const Route = createFileRoute("/_app/_tabs/activity")({ component: Activity });

const SHOWN = 100;

function Activity() {
  const isEmpty = useSummaries().every(({ used }) => !used);
  return (
    <Page>
      <PageTitle title="Activity" />
      {isEmpty ? (
        <Empty className="py-16">
          <EmptyHeader>
            <EmptyMedia>
              <NoContent className="h-40 text-forest dark:text-lime" />
            </EmptyMedia>
            <EmptyDescription>Expenses and payments show up here as they happen.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ActivityList limit={SHOWN} />
      )}
    </Page>
  );
}

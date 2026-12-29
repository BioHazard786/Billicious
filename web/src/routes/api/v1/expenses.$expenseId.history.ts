import { createFileRoute } from "@tanstack/react-router";

import { historyOf } from "@/api/history";
import { signedIn } from "@/api/http";

export const Route = createFileRoute("/api/v1/expenses/$expenseId/history")({
  server: {
    handlers: {
      GET: signedIn<{ expenseId: string }>(({ params, user }) =>
        historyOf(params.expenseId, user.id),
      ),
    },
  },
});

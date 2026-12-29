import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { ApiError, signedIn } from "@/api/http";
import { ratesFor } from "@/api/rates";

export const Route = createFileRoute("/api/v1/rates/$date")({
  server: {
    handlers: {
      GET: signedIn<{ date: string }>(async ({ params }) => {
        const date = z.iso.date().safeParse(params.date);
        // The rates we use do not go back further.
        if (!date.success || date.data < "1999-01-04") throw new ApiError("invalid");
        return ratesFor(date.data);
      }),
    },
  },
});

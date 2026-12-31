import { env } from "cloudflare:workers";

import { createDb } from "@/db/client";

export const db = createDb(env.DB);

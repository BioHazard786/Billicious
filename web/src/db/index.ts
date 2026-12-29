import { env } from "cloudflare:workers";

import { createDb } from "./client";

export const db = createDb(env.DB);

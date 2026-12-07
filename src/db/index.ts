import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL ?? "postgres://postgres@127.0.0.1:5433/redcube";

const globalForDb = globalThis as unknown as { pg?: ReturnType<typeof postgres> };
const client = globalForDb.pg ?? postgres(url, {
  // Serverless-friendly: functions freeze between requests, so don't hold sockets long
  // (a stale pooled socket hangs until TCP gives up).
  max: 1, // one connection per function instance
  max_pipeline: 1, // Supabase transaction pooler hangs on pipelined queries (Promise.all of selects)
  prepare: false,
  idle_timeout: 5,
  max_lifetime: 60,
  connect_timeout: 10,
});
if (process.env.NODE_ENV !== "production") globalForDb.pg = client;

export const db = drizzle(client, { schema });
export * from "./schema";

/* Applies drizzle/ migrations. Runs in the Netlify build when DATABASE_URL is set. */
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) { console.log("DATABASE_URL not set: skipping migrations."); process.exit(0); }
const client = postgres(url, { max: 1, prepare: false });
migrate(drizzle(client), { migrationsFolder: "drizzle" })
  .then(async () => { console.log("Migrations applied."); await client.end(); })
  .catch(async (e) => { console.error(e); await client.end(); process.exit(1); });

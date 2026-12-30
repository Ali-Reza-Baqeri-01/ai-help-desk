// Creates or updates the tables, and adds the starting data if the database is empty.
// Run it with "npm run db:setup", or "npm run db:reset" to start again.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import * as schema from "./schema";
import { seed } from "./seed";

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool, { schema });

  await migrate(db, { migrationsFolder: "./drizzle" });

  const isEmpty = (await db.$count(schema.clients)) === 0;
  if (isEmpty || process.argv.includes("--reset")) {
    await seed(db);
    console.log("Database ready, starting data added.");
  } else {
    console.log("Database ready.");
  }
  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

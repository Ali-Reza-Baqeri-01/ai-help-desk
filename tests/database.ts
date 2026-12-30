import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "@/db/schema";
import { seed } from "@/db/seed";
import type { Db } from "@/db/types";

// A real PostgreSQL that runs inside the test, so no Docker is needed.
// It is started once for each test file, because starting it is slow.
let started: Promise<Db> | undefined;

export async function newDatabase(): Promise<Db> {
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  return db;
}

/** The test database, with the starting data put back. */
export async function testDatabase() {
  const db = await (started ??= newDatabase());
  await db.delete(schema.aiCalls);
  await seed(db);
  return db;
}

export const ticketOf = { marta: 1, elena: 2, davide: 3, paolo: 4, sara: 5, luca: 6 };

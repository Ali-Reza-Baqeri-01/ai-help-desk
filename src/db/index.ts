import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import type { Db } from "./types";

// In development Next.js reloads this file often. Keeping the pool on
// globalThis stops it from opening new connections every time.
const store = globalThis as unknown as { pool?: Pool };

const pool = store.pool ?? new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
if (process.env.NODE_ENV !== "production") store.pool = pool;

export const db: Db = drizzle(pool, { schema });

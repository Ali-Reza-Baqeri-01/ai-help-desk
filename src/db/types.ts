import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema";

/** Any PostgreSQL database with our tables: the real one, or the small one used in tests. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

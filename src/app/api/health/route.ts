import { sql } from "drizzle-orm";
import { db } from "@/db";

export const dynamic = "force-dynamic";

/** Says if the app can reach the database. */
export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return Response.json({ app: "ok", database: "ok" });
  } catch {
    return Response.json({ app: "ok", database: "not reachable" }, { status: 503 });
  }
}

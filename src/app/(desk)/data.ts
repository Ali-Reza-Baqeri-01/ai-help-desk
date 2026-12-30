import "server-only";
import { cache } from "react";
import { db } from "@/db";
import { loadDesk } from "@/lib/desk";

/** The menu and the page both need this. "cache" makes one request load it only once. */
export const getDesk = cache(() => loadDesk(db));

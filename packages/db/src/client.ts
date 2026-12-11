import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";

export function connect(url: string) {
	// Prepared statements off: Supabase's transaction pooler (used from Vercel functions) does not support them.
	const client = postgres(url, { max: 5, prepare: false });
	return { db: drizzle(client, { schema }), close: () => client.end() };
}

export type Db = ReturnType<typeof connect>["db"];

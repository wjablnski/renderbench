import { connect, type Db } from "@renderbench/db";

let connection: ReturnType<typeof connect> | undefined;

/** One pool per server instance, opened on first use (never at build time). */
export function database(): Db {
	const url = process.env.DATABASE_URL;
	if (!url) throw new Error("DATABASE_URL is not set");
	connection ??= connect(url);
	return connection.db;
}

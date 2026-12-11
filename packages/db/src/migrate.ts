// Applies the Drizzle migrations to DATABASE_URL: `pnpm --filter @renderbench/db migrate`.
import { join } from "node:path";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { connect } from "./client.ts";

export const MIGRATIONS = join(import.meta.dirname, "../migrations");

export async function migrateDatabase(url: string): Promise<void> {
	const { db, close } = connect(url);
	try {
		await migrate(db, { migrationsFolder: MIGRATIONS });
	} finally {
		await close();
	}
}

if (import.meta.main) {
	const url = process.env.DATABASE_URL;
	if (!url) {
		console.error("DATABASE_URL is not set");
		process.exitCode = 1;
	} else {
		await migrateDatabase(url);
		console.log("migrations applied");
	}
}

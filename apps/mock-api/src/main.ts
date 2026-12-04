import { createServer } from "./server.ts";

const port = Number(process.env.PORT ?? 4000);
createServer().listen(port, () => {
	console.log(`mock-api listening on http://localhost:${port}`);
});

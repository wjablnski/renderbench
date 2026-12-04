import { expect, test } from "vitest";

// Imports by package name to verify the `exports` wiring every consumer relies on.
test("package resolves by its name", async () => {
  await expect(import("@renderbench/core")).resolves.toBeDefined();
});

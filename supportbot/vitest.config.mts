import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));
export default defineConfig({
  resolve: { alias: { "@": root.replace(/\/$/, ""), "server-only": `${root}tests/empty.ts` } },
  test: { include: ["tests/*.test.ts"], testTimeout: 20_000, hookTimeout: 30_000 },
});

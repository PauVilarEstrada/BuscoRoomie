import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

const TIMEOUT_MS = 30_000;

// Las pruebas de integración usan la DATABASE_URL de .env (o la del entorno en CI).
export default defineConfig(({ mode }) => ({
  test: {
    include: ["tests/**/*.test.ts", "src/**/*.test.ts"],
    env: { ...loadEnv(mode, process.cwd(), ""), NODE_ENV: "test", CRON_SECRET: "test-cron-secret" },
    testTimeout: TIMEOUT_MS,
    hookTimeout: TIMEOUT_MS,
    fileParallelism: false,
  },
}));

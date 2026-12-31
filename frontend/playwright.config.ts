import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  // Tests share one user and board, so they must not overlap
  workers: 1,
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL: "http://127.0.0.1:8001",
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      "npm run build && uv run --directory ../backend uvicorn app.main:app --port 8001",
    url: "http://127.0.0.1:8001/api/health",
    env: { DATABASE_PATH: path.join(tmpdir(), "pm-e2e.db") },
    timeout: 120_000,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});

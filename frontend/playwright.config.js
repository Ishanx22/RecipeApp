import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:5189" },
  webServer: [
    {
      gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
      command: "node ../backend/tests/browser-server.js",
      url: "http://127.0.0.1:5019/health/ready",
    },
    {
      command: "npm run dev -- --host 127.0.0.1 --port 5189 --strictPort",
      url: "http://127.0.0.1:5189",
      env: { E2E: "1" },
    },
  ],
});

import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:5174";
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  use: { baseURL },
  webServer: [
    {
      env: { NODE_ENV: "test", SRS_ADAPTER: "fixture" },
      command: "node --env-file-if-exists=.env.demo apps/api/dist/worker.js",
      wait: { stdout: /Draft worker ready/ },
    },
    {
      env: {
        NODE_ENV: "test",
        DAILY_API_KEY: "",
        OPENAI_API_KEY: "",
        PORT: "3011",
        SRS_ADAPTER: "fixture",
      },
      command: "node --env-file-if-exists=.env.demo apps/api/dist/server.js",
      url: "http://127.0.0.1:3011/api/health",
    },
    {
      env: { SF_API_PORT: "3011" },
      command: "pnpm --filter @sf/web dev --port 5174",
      url: baseURL,
    },
  ],
});

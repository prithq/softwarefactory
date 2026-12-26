import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:5173";
export default defineConfig({
  testDir: "e2e",
  use: { baseURL },
  webServer: [
    {
      command: "node --env-file-if-exists=.env apps/api/dist/server.js",
      url: "http://127.0.0.1:3000/api/health",
    },
    { command: "pnpm --filter @sf/web dev", url: baseURL },
  ],
});

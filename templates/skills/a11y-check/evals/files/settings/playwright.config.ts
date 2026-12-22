import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "http://localhost:5311" },
  webServer: { command: "npx vite --port 5311 --strictPort", url: "http://localhost:5311" },
});

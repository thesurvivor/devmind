import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "http://localhost:5312" },
  webServer: { command: "npx vite --port 5312 --strictPort", url: "http://localhost:5312" },
});

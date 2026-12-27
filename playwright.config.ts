import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  forbidOnly: true,
  webServer: {
    command: "python3 -m http.server 4173 --bind 127.0.0.1 --directory fixtures/tooling/site-build",
    url: "http://127.0.0.1:4173",
  },
  use: { baseURL: "http://127.0.0.1:4173" },
});

import { defineConfig } from "@playwright/test";
export default defineConfig({
  timeout: 90000,
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3100", channel: "chrome" },
  webServer: {
    command: "npm run dev -- --port 3100",
    env: { CLASSFLOW_TEST: "1" },
    url: "http://127.0.0.1:3100",
    reuseExistingServer: true,
  },
});

import { defineConfig } from "@playwright/test";

// Configuração Playwright para testes E2E e acessibilidade automática (RNF-USA-02)
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "on-first-retry",
  },
  webServer: {
    command: "node e2e/server.js",
    url: "http://127.0.0.1:4173/api/v1/health",
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});

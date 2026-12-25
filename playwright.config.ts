// Testes no navegador (Playwright). Sobem o Worker local com um banco só deles, em .wrangler/e2e.
// Uso: npm run e2e  (a porta 8787 precisa estar livre; o endereço local do Caramujo usa essa porta).
// Sem os navegadores do Playwright instalados, aponte CHROME para um Chromium da máquina.
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/preparar.ts",
  timeout: 120_000,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://caramujo.localhost:8787",
    launchOptions: process.env.CHROME ? { executablePath: process.env.CHROME } : {},
  },
  webServer: {
    command:
      "rm -rf .wrangler/e2e && npx wrangler d1 migrations apply BANCO --local --persist-to .wrangler/e2e && npx wrangler dev --port 8787 --ip :: --persist-to .wrangler/e2e",
    url: "http://caramujo.localhost:8787/robots.txt",
    timeout: 120_000,
    reuseExistingServer: false,
  },
});

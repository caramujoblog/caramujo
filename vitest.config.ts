import { defineConfig } from "vitest/config";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";

export default defineConfig(async () => {
  const migracoes = await readD1Migrations("./migrations");
  return {
    plugins: [
      cloudflareTest({
        wrangler: { configPath: "./wrangler.jsonc" },
        miniflare: {
          bindings: {
            MIGRACOES_TESTE: migracoes,
            SEGREDO_HASH: "segredo-de-teste",
            SEGREDO_SENHAS: "chave-das-senhas-de-teste",
            SEGREDO_WEBHOOK: "webhook-de-teste",
            TURNSTILE_SEGREDO: "1x0000000000000000000000000000000AA",
          },
        },
      }),
    ],
    test: {
      include: ["test/**/*.test.ts"],
      setupFiles: ["./test/preparar-banco.ts"],
    },
  };
});

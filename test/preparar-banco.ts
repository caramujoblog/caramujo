// Aplica as migrações no D1 local antes dos testes.
import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import type { Ambiente } from "../src/tipos";

const ambiente = env as unknown as Ambiente & { MIGRACOES_TESTE: Parameters<typeof applyD1Migrations>[1] };
await applyD1Migrations(ambiente.BANCO, ambiente.MIGRACOES_TESTE);

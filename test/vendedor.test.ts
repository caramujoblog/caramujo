import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import worker from "../src/index";
import { documentoMascarado, nomeAbreviado } from "../src/lib/vendedor";
import { aplicarEvento } from "../src/pagamentos/servico";
import { ambiente, entrar, novaConta, PRINCIPAL } from "./ajuda";

// Dados fictícios: nenhum dado real do vendedor entra no repositório.
const VENDEDOR = {
  VENDEDOR_NOME: "Maria Clara de Souza Lima",
  VENDEDOR_DOCUMENTO: "123.456.789-09",
  VENDEDOR_ENDERECO: "Rua das Flores, 10, Centro, Pelotas-RS, CEP 96000-000",
};
const amb = { ...ambiente, ...VENDEDOR };

async function pedir(url: string, cookie?: string): Promise<string> {
  const ctx = createExecutionContext();
  const r = await worker.fetch(new Request(url, cookie ? { headers: { cookie } } : undefined), amb, ctx);
  await waitOnExecutionContext(ctx);
  return r.text();
}

describe("dados do vendedor", () => {
  it("abrevia o nome do meio e cobre parte do CPF", () => {
    expect(nomeAbreviado("Maria Clara de Souza Lima")).toBe("Maria C. S. Lima");
    expect(nomeAbreviado("João Silva")).toBe("João Silva");
    expect(nomeAbreviado("Maria_Clara_de_Souza_Lima")).toBe("Maria C. S. Lima");
    expect(documentoMascarado("123.456.789-09")).toBe("CPF ***.456.789-**");
    expect(documentoMascarado("12345678000190")).toBe("CNPJ 12.345.678/0001-90");
  });

  it("a página pública não mostra nada pessoal", async () => {
    const html = await pedir(`${PRINCIPAL}/dados-do-vendedor/`);
    expect(html).toContain("Decreto 7.962/2013");
    for (const proibido of ["Maria", "456.789", "Rua das Flores"]) expect(html).not.toContain(proibido);
  });

  it("a tela de assinatura mostra só a versão abreviada", async () => {
    const { email, senha } = await novaConta("vendedortela");
    const cookie = await entrar(email, senha);
    const html = await pedir(`${PRINCIPAL}/escrivaninha/plano/`, cookie);
    expect(html).toContain("Maria C. S. Lima, CPF ***.456.789-**");
    expect(html).not.toContain("123.456.789-09");
    expect(html).not.toContain("Rua das Flores");
  });

  it("o e-mail de confirmação leva os dados completos, só na ativação", async () => {
    const { email, usuarioId } = await novaConta("vendedoremail");
    await aplicarEvento(amb, "falso", { id: crypto.randomUUID(), tipo: "assinatura_ativada", usuarioId, idExterno: "sub_v", periodo: "anual" });
    await aplicarEvento(amb, "falso", { id: crypto.randomUUID(), tipo: "assinatura_renovada", usuarioId, idExterno: "sub_v", periodo: "anual" });
    const { results } = await ambiente.BANCO.prepare("SELECT texto FROM correio_simulado WHERE para = ? AND assunto LIKE 'Concha%'")
      .bind(email)
      .all<{ texto: string }>();
    expect(results).toHaveLength(1);
    expect(results[0]?.texto).toContain("Nome: Maria Clara de Souza Lima");
    expect(results[0]?.texto).toContain("CPF: 123.456.789-09");
    expect(results[0]?.texto).toContain("Endereço: Rua das Flores");
  });
});

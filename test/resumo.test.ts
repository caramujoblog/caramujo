import { describe, expect, it } from "vitest";
import { resumir, textoSimples } from "../src/lib/markdown";

describe("resumo dos textos", () => {
  it("pula a legenda em itálico logo abaixo da imagem", () => {
    const md = "![Dois homens olhando a lua.](https://caramujo.blog/i/4/a.jpg)\n\n*Caspar David Friedrich, Dois homens contemplando a lua. Domínio público.*\n\n*O maior dos pesos.* E se um dia um demônio te dissesse:";
    expect(resumir(md)).toBe("O maior dos pesos. E se um dia um demônio te dissesse:");
  });

  it("pula a legenda também sem linha em branco entre ela e a imagem", () => {
    expect(resumir("![x](/i/1/a.jpg)\n_Foto de Ana._\n\nO texto começa aqui.")).toBe("O texto começa aqui.");
  });

  it("mantém o itálico que não é legenda de imagem", () => {
    expect(resumir("*Nunca* pude entender a conversação.")).toBe("Nunca pude entender a conversação.");
    expect(resumir("Antes.\n\n*Um parágrafo todo em itálico.*\n\nDepois.")).toBe("Antes. Um parágrafo todo em itálico. Depois.");
  });

  it("tira a barra das quebras de linha dos versos", () => {
    const md = "Ser poeta é ser mais alto, é ser maior\\\nDo que os homens! Morder como quem beija!\\\nÉ ser mendigo";
    expect(textoSimples(md)).toBe("Ser poeta é ser mais alto, é ser maior Do que os homens! Morder como quem beija! É ser mendigo");
    expect(textoSimples("um caminho \\ no meio")).toBe("um caminho \\ no meio");
  });
});

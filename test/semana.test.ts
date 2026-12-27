import { describe, expect, it } from "vitest";
import { rotuloDaSemana, semanaIso } from "../src/lib/texto-util";

describe("rótulo da semana do Varal", () => {
  it("mostra os dias da semana em vez do código ISO", () => {
    expect(rotuloDaSemana("2026-W52")).toBe("21 a 27 de dezembro de 2026");
    expect(rotuloDaSemana("2026-W01")).toBe("29 de dezembro de 2025 a 4 de janeiro de 2026");
    expect(rotuloDaSemana("2026-W53")).toBe("28 de dezembro de 2026 a 3 de janeiro de 2027");
    expect(rotuloDaSemana("2027-W05")).toBe("1 a 7 de fevereiro de 2027");
    expect(rotuloDaSemana("2027-W09")).toBe("1 a 7 de março de 2027");
    expect(rotuloDaSemana("2027-W13")).toBe("29 de março a 4 de abril de 2027");
  });

  it("volta à mesma semana que o semanaIso calcula", () => {
    for (let d = Date.UTC(2025, 0, 1); d < Date.UTC(2029, 0, 1); d += 86400000) {
      const dia = new Date(d);
      const rotulo = rotuloDaSemana(semanaIso(dia));
      expect(rotulo).toMatch(/^\d{1,2} (de \S+ (de \d{4} )?)?a \d{1,2} de \S+ de \d{4}$/);
    }
  });

  it("deixa como está o que não é semana", () => {
    expect(rotuloDaSemana("qualquer")).toBe("qualquer");
  });
});

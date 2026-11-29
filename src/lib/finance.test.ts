import { describe, it, expect } from "vitest";
import { gerarVencimentos, situacaoEfetiva, entradaNoDia } from "./finance";

describe("finance rules", () => {
  it("generates installments from start date and due day", () => {
    expect(gerarVencimentos("2026-01-15", 10, 3)).toEqual(["2026-02-10", "2026-03-10", "2026-04-10"]);
    expect(gerarVencimentos("2026-01-05", 31, 2)).toEqual(["2026-01-31", "2026-02-28"]);
  });
  it("pending before today is overdue", () => {
    expect(situacaoEfetiva({ situacao: "pendente", vencimento: "2026-11-28" }, "2026-11-29")).toBe("atrasada");
    expect(situacaoEfetiva({ situacao: "pendente", vencimento: "2026-11-29" }, "2026-11-29")).toBe("pendente");
    expect(situacaoEfetiva({ situacao: "paga", vencimento: "2026-01-01" }, "2026-11-29")).toBe("paga");
  });
  it("recurring income repeats monthly", () => {
    const e = { id: "1", descricao: "s", valor: 1, data_recebimento: "2026-10-05", recorrente: true };
    expect(entradaNoDia(e, "2026-12-05")).toBe(true);
    expect(entradaNoDia(e, "2026-09-05")).toBe(false);
  });
});

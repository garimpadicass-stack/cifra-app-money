import { describe, it, expect } from "vitest";
import { maiorDeIdade, metaDiaria, performanceMes, simularCompra, sugestaoReserva } from "./rules";

describe("Cifra v2 rules", () => {
  it("blocks under 18", () => {
    expect(maiorDeIdade("2008-12-01", "2026-12-01")).toBe(true);
    expect(maiorDeIdade("2008-12-02", "2026-12-01")).toBe(false);
  });
  it("daily goal = (informed − fixed) / days", () => {
    expect(metaDiaria(3000, 900, 30)).toBe(70);
    expect(metaDiaria(500, 900, 30)).toBe(0);
  });
  it("month performance is income minus outflows", () => {
    const r = performanceMes(2026, 11, [{ id: "e", descricao: "s", valor: 5000, data_recebimento: "2026-12-05", recorrente: false }],
      [{ id: "p", compromisso_id: "c", numero: 1, vencimento: "2026-12-10", valor: 1000, situacao: "paga", data_pagamento: "2026-12-10" }],
      [{ id: "a", descricao: "x", valor: 200, data: "2026-12-03", categoria_id: null }],
      [{ id: "g", valor: 50, data: "2026-12-04", categoria_id: null, descricao: null }]);
    expect(r.resultado).toBe(3750);
  });
  it("simulator splits installments and income share", () => {
    const s = simularCompra(1200, "2026-12-10", 4, 3000);
    expect(s.parcela).toBe(300); expect(s.meses).toHaveLength(4); expect(s.pctRenda).toBe(0.1);
  });
  it("reserve suggestion is 10% of income capped by what is missing", () => {
    expect(sugestaoReserva(5000, 10000, 0)).toBe(500);
    expect(sugestaoReserva(5000, 1000, 800)).toBe(200);
  });
});

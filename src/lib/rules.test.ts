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

import { saldoConfirmado } from "./rules";
import { resumoTopico } from "./topicos";
describe("Cifra v3 rules", () => {
  it("balance starts at zero and only moves with confirmations", () => {
    expect(saldoConfirmado([])).toBe(0);
    expect(saldoConfirmado([{ tipo: "entrada", valor: 3000 }, { tipo: "saida", valor: 1200 }])).toBe(1800);
    expect(saldoConfirmado([{ tipo: "saida", valor: 50 }])).toBe(-50);
  });
  it("topic shows the earliest month with unpaid installments and only what is unpaid there", () => {
    const c = { id: "c", nome: "x", destinatario: null, valor_parcela: 100, total_parcelas: 3, dia_vencimento: 5, data_inicio: "2026-12-01", data_termino: null, observacoes: null, encerrado: false, topico_id: "t" };
    const p = (id: string, cid: string, v: string, valor: number, situacao: "paga" | "pendente") => ({ id, compromisso_id: cid, numero: 1, vencimento: v, valor, situacao, data_pagamento: null });
    const r = resumoTopico([c, { ...c, id: "d" }] as never, [p("1", "c", "2026-12-05", 100, "paga"), p("2", "d", "2026-12-20", 250, "pendente"), p("3", "c", "2027-01-05", 100, "pendente")], "2026-12-03");
    expect(r).toMatchObject({ aPagar: 250, mes: "2026-12" });
    const tudoPagoDez = resumoTopico([c, { ...c, id: "d" }] as never, [p("1", "c", "2026-12-05", 100, "paga"), p("2", "d", "2026-12-20", 250, "paga"), p("3", "c", "2027-01-05", 100, "pendente"), p("4", "d", "2027-01-20", 250, "pendente"), p("5", "c", "2027-02-05", 100, "pendente")], "2026-12-18");
    expect(tudoPagoDez).toMatchObject({ aPagar: 350, mes: "2027-01" });
    const nada = resumoTopico([c] as never, [p("1", "c", "2026-12-05", 100, "paga")], "2026-12-18");
    expect(nada).toMatchObject({ aPagar: 0, mes: null });
  });
});

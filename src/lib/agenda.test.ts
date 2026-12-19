import { describe, expect, it } from "vitest";
import { datasRepeticao, montarAgenda } from "./agenda";

const comp = { id: "c", nome: "Raimundo", destinatario: null, valor_parcela: 1784, total_parcelas: 3, dia_vencimento: 27, data_inicio: "2026-12-01", data_termino: null, observacoes: null, encerrado: false };
const base = { de: "2026-12-01", ate: "2027-01-31", comps: [comp], parcelas: [], entradas: [], avulsos: [], confs: [] };

describe("agenda", () => {
  it("a paid installment moves to the day it was paid; an unpaid one stays on its due day", () => {
    const parcelas = [
      { id: "1", compromisso_id: "c", numero: 1, vencimento: "2026-12-27", valor: 1784, situacao: "paga" as const, data_pagamento: "2026-12-18" },
      { id: "2", compromisso_id: "c", numero: 2, vencimento: "2027-01-27", valor: 1784, situacao: "pendente" as const, data_pagamento: null },
    ];
    const confs = [{ id: "k", tipo: "saida" as const, origem_id: "1", data: "2026-12-18", valor: 1784 }];
    const ag = montarAgenda({ ...base, parcelas, confs });
    expect(ag.map((x) => [x.ref, x.data])).toEqual([["1", "2026-12-18"], ["2", "2027-01-27"]]);
  });

  it("an installment paid before using the app (paid, no confirmation) is never an outflow", () => {
    const parcelas = [{ id: "0", compromisso_id: "c", numero: 1, vencimento: "2026-12-04", valor: 1000, situacao: "paga" as const, data_pagamento: "2026-12-04" }];
    expect(montarAgenda({ ...base, parcelas })).toEqual([]);
  });

  it("a confirmed income moves to the day it was received, only for that month", () => {
    const entradas = [{ id: "s", descricao: "Salário", valor: 3000, data_recebimento: "2026-11-27", recorrente: true }];
    const confs = [{ id: "k", tipo: "entrada" as const, origem_id: "s", data: "2026-12-18", valor: 3000 }];
    const ag = montarAgenda({ ...base, entradas, confs });
    expect(ag.map((x) => [x.data, x.confirmado])).toEqual([["2026-12-18", true], ["2027-01-27", false]]);
  });

  it("a confirmed one-off or investment moves to its confirmation day and keeps its kind", () => {
    const avulsos = [{ id: "a", descricao: "Tesouro", valor: 500, data: "2026-12-30", categoria_id: "inv" }, { id: "b", descricao: "Conserto", valor: 80, data: "2026-12-10", categoria_id: null }];
    const confs = [{ id: "k", tipo: "saida" as const, origem_id: "a", data: "2026-12-18", valor: 500 }];
    const ag = montarAgenda({ ...base, avulsos, confs, invCatId: "inv" });
    expect(ag.map((x) => [x.tipo, x.data, x.confirmado])).toEqual([["inv", "2026-12-18", true], ["av", "2026-12-10", false]]);
  });

  it("a paid installment shows the real amount paid, keeping the planned one", () => {
    const parcelas = [{ id: "1", compromisso_id: "c", numero: 1, vencimento: "2026-12-27", valor: 1100, situacao: "paga" as const, data_pagamento: "2026-12-18" }];
    const confs = [{ id: "k", tipo: "saida" as const, origem_id: "1", data: "2026-12-18", valor: 1150.5 }];
    expect(montarAgenda({ ...base, parcelas, confs })[0]).toMatchObject({ valor: 1150.5, previsto: 1100, data: "2026-12-18" });
  });

  it("a repeating income can skip one month or stop from a month on", () => {
    const entradas = [{ id: "s", descricao: "Salário", valor: 2100, data_recebimento: "2027-01-05", recorrente: true }];
    const r = { ...base, de: "2027-01-01", ate: "2027-04-30", entradas };
    expect(montarAgenda({ ...r, ajustes: { "x:s:2027-02": 1 } }).map((x) => x.prevista)).toEqual(["2027-01-05", "2027-03-05", "2027-04-05"]);
    expect(montarAgenda({ ...r, ajustes: { "fim:s": 20270305 } }).map((x) => x.prevista)).toEqual(["2027-01-05", "2027-02-05"]);
  });

  it("repetition: once, n months, or no end (capped)", () => {
    expect(datasRepeticao("2026-12-31", 1)).toEqual(["2026-12-31"]);
    expect(datasRepeticao("2026-12-31", 3)).toEqual(["2026-12-31", "2027-01-31", "2027-02-28"]);
    expect(datasRepeticao("2026-12-27", null, 120)).toHaveLength(120);
  });
});

import { describe, expect, it } from "vitest";
import { faturas, limiteUsado, vencimentoFatura } from "./cartao";

const c = { id: "k", nome: "Platinum", limite: 5000, fechamento: 5, vencimento: 12 };
const compra = (id: string, data: string, valor: number) => ({ id, descricao: id, valor, data, categoria_id: "k" });

describe("cartão", () => {
  it("purchases up to the closing day go to this month's bill, later ones to the next", () => {
    expect(vencimentoFatura("2026-12-05", c)).toBe("2026-12-12");
    expect(vencimentoFatura("2026-12-06", c)).toBe("2027-01-12");
    expect(vencimentoFatura("2026-12-30", { fechamento: 28, vencimento: 5 })).toBe("2027-02-05");
    expect(vencimentoFatura("2026-12-20", { fechamento: 28, vencimento: 5 })).toBe("2027-01-05");
  });
  it("groups purchases into bills, matches the payment, and counts unpaid bills in the limit", () => {
    const fs = faturas([c], [compra("a", "2026-12-01", 100), compra("b", "2026-12-04", 50), compra("c", "2026-12-20", 300)],
      [{ id: "p", tipo: "saida", origem_id: "k", data: "2026-12-11", valor: 150 }]);
    expect(fs.map((f) => [f.vencimento, f.total, f.paga])).toEqual([["2026-12-12", 150, true], ["2027-01-12", 300, false]]);
    expect(limiteUsado(c, fs)).toBe(300);
  });
});

import { describe, expect, it } from "vitest";
import { extrato, saldoBeneficio } from "./beneficio";

describe("VR / VA", () => {
  const b = { id: "v", nome: "VR · Alelo", valor: 901, dia: 27, inicio: "2026-11-27" };
  it("credits every month on its day and subtracts what was spent", () => {
    const gastos = [{ id: "g1", valor: 120.5, data: "2026-12-02", categoria_id: "v", descricao: "S|Mercado" }, { id: "g2", valor: 50, data: "2026-12-10", categoria_id: "v", descricao: "E|Crédito extra" }];
    const ex = extrato(b, gastos, "2026-12-27");
    expect(ex.filter((m) => m.tipo === "E").length).toBe(3);
    expect(saldoBeneficio(ex)).toBe(901 * 2 + 50 - 120.5);
    expect(saldoBeneficio(extrato(b, gastos, "2026-12-26"))).toBe(901 + 50 - 120.5);
  });
});

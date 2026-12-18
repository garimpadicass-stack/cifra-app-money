import { describe, expect, it } from "vitest";
import { ajusteParaSaldo, descontoDiario, saldoApp, totalMensal, valorDiario } from "./diario";

describe("diário", () => {
  const g = { mercado: 900, lazer: 300, delivery: 350, _inicio: 20261217 };
  it("daily budget = monthly total ÷ days in the month", () => {
    expect(totalMensal(g)).toBe(1550);
    expect(valorDiario(g, "2026-12-18")).toBe(50);
  });
  it("is taken out every day from the start, already on the current day; a confirmed day uses its real amount", () => {
    expect(descontoDiario(g, "2026-12-18")).toBe(100);
    expect(descontoDiario({ ...g, "d:2026-12-17": 0 }, "2026-12-18")).toBe(50);
    expect(descontoDiario({ ...g, "d:2026-12-17": 80 }, "2026-12-18")).toBe(130);
  });
  it("does nothing before it is set up", () => {
    expect(descontoDiario({ mercado: 900 }, "2026-12-18")).toBe(0);
    expect(descontoDiario({ ...g, _inicio: 20261219 }, "2026-12-18")).toBe(0);
  });

  it("adjusting the balance makes it equal what the person really has, and later confirmations keep counting", () => {
    const confs = [{ tipo: "saida" as const, valor: 3300 }];
    const aj = ajusteParaSaldo(3908, confs, g, "2026-12-18");
    const g2 = { ...g, _ajuste: aj };
    expect(saldoApp(confs, g2, "2026-12-18")).toBe(3908);
    expect(saldoApp([...confs, { tipo: "saida" as const, valor: 1000 }], g2, "2026-12-18")).toBe(2908);
  });
});

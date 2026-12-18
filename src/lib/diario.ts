import { addDaysISO, fromISO } from "./finance";
import { saldoConfirmado } from "./rules";

/**
 * Daily budget ("diário"). The person tells how much they spend per month on everyday things;
 * the total ÷ days in the month is taken out of the balance every day, already in the morning,
 * as if it had been spent. At the end of the day they can say how much they really spent
 * (or that they spent nothing), and that real amount replaces the budget for that day.
 *
 * Everything lives in perfil.gastos_mensais (jsonb): one key per category with its monthly amount,
 * "_inicio" with the first day (yyyymmdd as a number) and "d:YYYY-MM-DD" with the real amount of a confirmed day.
 */
export const CATS_DIARIO = ["mercado", "lazer", "medicamentos", "saude", "delivery", "transporte"] as const;
export type CatDiario = (typeof CATS_DIARIO)[number];
type G = Record<string, number> | null | undefined;

export const totalMensal = (g: G) => CATS_DIARIO.reduce((s, k) => s + Number(g?.[k] ?? 0), 0);
export const inicioDiario = (g: G): string | null => {
  const n = g?.["_inicio"]; if (!n) return null;
  const s = String(n); return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
};
const diasNoMesDe = (iso: string) => { const d = fromISO(iso); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); };

/** Budget for one day: monthly total ÷ days of that month, in cents. */
export const valorDiario = (g: G, iso: string) => Math.round((totalMensal(g) / diasNoMesDe(iso)) * 100) / 100;
/** Real amount confirmed for a day, or undefined while it is still the budget. */
export const realDoDia = (g: G, iso: string): number | undefined => (g && `d:${iso}` in g ? Number(g[`d:${iso}`]) : undefined);

/** Total taken out of the balance from the first day up to and including `hoje`. */
export function descontoDiario(g: G, hoje: string): number {
  const ini = inicioDiario(g); if (!ini || totalMensal(g) <= 0) return 0;
  let total = 0;
  for (let d = ini; d <= hoje; d = addDaysISO(d, 1)) total += realDoDia(g, d) ?? valorDiario(g, d);
  return Math.round(total * 100) / 100;
}

export const isoParaNum = (iso: string) => Number(iso.replace(/-/g, ""));

/**
 * First day the person uses the app (first day of the month they started), kept in perfil.gastos_mensais["_comeco"].
 * Nothing before it is shown as an outflow or income in any month: that money moved before the app existed for them.
 */
export const comecoApp = (g: G): string | null => {
  const n = g?.["_comeco"]; if (!n) return null;
  const s = String(n); return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
};
export const primeiroDoMes = (iso: string) => `${iso.slice(0, 7)}-01`;

/**
 * Balance shown in the app = confirmed income − confirmed outflows − daily budget so far + manual adjustment.
 * The adjustment ("_ajuste" in perfil.gastos_mensais) lets the person say "what I really have today is X":
 * it is set to whatever makes the balance equal X right now, and it never shows up in any month.
 */
export function saldoApp(confs: { tipo: "entrada" | "saida"; valor: number }[], g: G, hoje: string) {
  return Math.round((saldoConfirmado(confs) - descontoDiario(g, hoje) + Number(g?.["_ajuste"] ?? 0)) * 100) / 100;
}
/** New "_ajuste" so that the balance becomes `alvo` today. */
export function ajusteParaSaldo(alvo: number, confs: { tipo: "entrada" | "saida"; valor: number }[], g: G, hoje: string) {
  const semAjuste = saldoApp(confs, g, hoje) - Number(g?.["_ajuste"] ?? 0);
  return Math.round((alvo - semAjuste) * 100) / 100;
}

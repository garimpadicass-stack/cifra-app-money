import { fromISO, toISO, type Categoria, type Gasto } from "./finance";

/**
 * Meal / food vouchers (VR, VA): money that never goes through the bank account, so it stays out of the balance
 * and the calendar and has its own balance. Built on existing tables:
 * - a voucher is a `categorias` row with chave "beneficio" and nome like "VR · Alelo";
 * - its monthly credit lives in perfil.gastos_mensais: "bv:<id>" amount, "bd:<id>" day, "bi:<id>" first day (yyyymmdd);
 * - each spend or extra credit is a `gastos_diarios` row with categoria_id = the voucher and descricao starting
 *   with "S|" (spend) or "E|" (credit).
 */
export const CHAVE_BENEFICIO = "beneficio";
type G = Record<string, number> | null | undefined;

export type Beneficio = { id: string; nome: string; valor: number; dia: number; inicio: string | null };
const numIso = (n: number | undefined) => { if (!n) return null; const s = String(n); return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`; };

export const beneficiosDe = (cats: Categoria[], g: G): Beneficio[] =>
  cats.filter((c) => c.chave === CHAVE_BENEFICIO).map((c) => ({
    id: c.id, nome: c.nome ?? "VR", valor: Number(g?.[`bv:${c.id}`] ?? 0), dia: Number(g?.[`bd:${c.id}`] ?? 1), inicio: numIso(g?.[`bi:${c.id}`]),
  }));

export type MovBeneficio = { id: string; tipo: "E" | "S"; descricao: string; valor: number; data: string; automatico?: boolean };

/** Monthly credits that already happened (from the first day up to today), on the voucher's day. */
export function creditosAutomaticos(b: Beneficio, hoje: string): MovBeneficio[] {
  if (!b.inicio || !(b.valor > 0)) return [];
  const out: MovBeneficio[] = []; const ini = fromISO(b.inicio);
  for (let d = new Date(ini.getFullYear(), ini.getMonth(), 1); ; d.setMonth(d.getMonth() + 1)) {
    const dia = toISO(new Date(d.getFullYear(), d.getMonth(), Math.min(b.dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())));
    if (dia > hoje) break;
    if (dia >= b.inicio) out.push({ id: `auto${dia}`, tipo: "E", descricao: "Crédito mensal", valor: b.valor, data: dia, automatico: true });
  }
  return out;
}

export function extrato(b: Beneficio, gastos: Gasto[], hoje: string): MovBeneficio[] {
  const manuais = gastos.filter((g) => g.categoria_id === b.id).map((g): MovBeneficio => {
    const [tipo, ...resto] = (g.descricao ?? "S|").split("|");
    return { id: g.id, tipo: tipo === "E" ? "E" : "S", descricao: resto.join("|"), valor: Number(g.valor), data: g.data };
  });
  return [...creditosAutomaticos(b, hoje), ...manuais].sort((x, y) => y.data.localeCompare(x.data));
}

export const saldoBeneficio = (movs: MovBeneficio[]) => Math.round(movs.reduce((s, m) => s + (m.tipo === "E" ? 1 : -1) * m.valor, 0) * 100) / 100;

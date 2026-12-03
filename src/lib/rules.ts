import { entradaNoDia, fromISO, toISO, type Avulso, type Compromisso, type Entrada, type Gasto, type Parcela } from "./finance";

/** True when the person is at least 18 years old on `hoje`. */
export function maiorDeIdade(nascimento: string, hoje: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nascimento)) return false;
  const [y, m, d] = nascimento.split("-").map(Number);
  const limite = `${y! + 18}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return limite <= hoje;
}

export const diasNoMes = (ano: number, mes: number) => new Date(ano, mes + 1, 0).getDate();

/** Daily goal = (monthly spending informed − fixed commitments of the month) ÷ days in month, never negative. */
export function metaDiaria(somaInformada: number, fixosDoMes: number, dias: number): number {
  if (dias <= 0) return 0;
  return Math.max(0, Math.round(((somaInformada - fixosDoMes) / dias) * 100) / 100);
}

const sum = (xs: number[]) => xs.reduce((s, v) => s + Number(v), 0);
const mesDe = (iso: string) => iso.slice(0, 7);

/** Every day of a month as ISO strings. */
export function diasDoMes(ano: number, mes: number): string[] {
  return Array.from({ length: diasNoMes(ano, mes) }, (_, i) => toISO(new Date(ano, mes, i + 1)));
}

/** Income received in a month (recurring entries count once per month). */
export function entradasDoMes(entradas: Entrada[], ano: number, mes: number): number {
  const dias = diasDoMes(ano, mes);
  return sum(entradas.flatMap((e) => dias.filter((d) => entradaNoDia(e, d)).map(() => Number(e.valor))));
}

/** Total income from the first entry up to and including `ate`. */
export function entradasAte(entradas: Entrada[], ate: string): number {
  let total = 0;
  for (const e of entradas) {
    if (e.data_recebimento > ate) continue;
    if (!e.recorrente) { total += Number(e.valor); continue; }
    const b = fromISO(e.data_recebimento), a = fromISO(ate);
    let n = (a.getFullYear() - b.getFullYear()) * 12 + a.getMonth() - b.getMonth() + 1;
    const diaNoUltimo = Math.min(b.getDate(), diasNoMes(a.getFullYear(), a.getMonth()));
    if (a.getDate() < diaNoUltimo) n--;
    total += Math.max(0, n) * Number(e.valor);
  }
  return total;
}

/** Current balance = income up to today − paid installments − one-off payments − daily spending (up to today). */
export function saldoAtual(hoje: string, entradas: Entrada[], parcelas: Parcela[], avulsos: Avulso[], gastos: Gasto[]): number {
  return entradasAte(entradas, hoje)
    - sum(parcelas.filter((p) => p.situacao === "paga" && (p.data_pagamento ?? p.vencimento) <= hoje).map((p) => p.valor))
    - sum(avulsos.filter((a) => a.data <= hoje).map((a) => a.valor))
    - sum(gastos.filter((g) => g.data <= hoje).map((g) => g.valor));
}

/** Installments of active commitments due in a month. */
export function fixosDoMes(parcelas: Parcela[], comps: Compromisso[], ano: number, mes: number): number {
  const enc = new Set(comps.filter((c) => c.encerrado).map((c) => c.id));
  const m = `${ano}-${String(mes + 1).padStart(2, "0")}`;
  return sum(parcelas.filter((p) => mesDe(p.vencimento) === m && !enc.has(p.compromisso_id)).map((p) => p.valor));
}

/** Month performance = everything that came in − everything that went out (paid installments, one-offs, daily spending). */
export function performanceMes(ano: number, mes: number, entradas: Entrada[], parcelas: Parcela[], avulsos: Avulso[], gastos: Gasto[]) {
  const m = `${ano}-${String(mes + 1).padStart(2, "0")}`;
  const entrou = entradasDoMes(entradas, ano, mes);
  const saiu = sum(parcelas.filter((p) => p.situacao === "paga" && mesDe(p.data_pagamento ?? p.vencimento) === m).map((p) => p.valor))
    + sum(avulsos.filter((a) => mesDe(a.data) === m).map((a) => a.valor))
    + sum(gastos.filter((g) => mesDe(g.data) === m).map((g) => g.valor));
  return { entrou, saiu, resultado: Math.round((entrou - saiu) * 100) / 100 };
}

/** Purchase simulator: splits total into equal installments, monthly from the first date. Nothing is saved. */
export function simularCompra(total: number, primeira: string, n: number, rendaMensal: number) {
  const parcela = n > 0 ? Math.round((total / n) * 100) / 100 : 0;
  const ini = fromISO(primeira);
  const meses = Array.from({ length: Math.max(0, n) }, (_, i) => {
    const d = new Date(ini.getFullYear(), ini.getMonth() + i, 1);
    return { ano: d.getFullYear(), mes: d.getMonth(), valor: parcela };
  });
  return { parcela, meses, pctRenda: rendaMensal > 0 ? parcela / rendaMensal : null };
}

/** Suggested monthly saving: 10% of the average monthly income, capped at what is missing for the goal. */
export function sugestaoReserva(rendaMediaMensal: number, meta: number, guardado: number): number {
  const falta = Math.max(0, meta - guardado);
  return Math.round(Math.min(rendaMediaMensal * 0.1, falta) * 100) / 100;
}

/** Average monthly income over the last `n` months ending in the given month. */
export function rendaMedia(entradas: Entrada[], ano: number, mes: number, n = 3): number {
  let t = 0;
  for (let i = 0; i < n; i++) { const d = new Date(ano, mes - i, 1); t += entradasDoMes(entradas, d.getFullYear(), d.getMonth()); }
  return t / n;
}

/** Balance = confirmed income − confirmed outflows. Starts at 0; projections never change it. */
export function saldoConfirmado(confs: { tipo: "entrada" | "saida"; valor: number }[]): number {
  return Math.round(confs.reduce((s, c) => s + (c.tipo === "entrada" ? 1 : -1) * Number(c.valor), 0) * 100) / 100;
}

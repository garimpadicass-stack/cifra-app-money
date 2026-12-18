import { t } from "./i18n";
import { getLocale } from "./locale";
import { type Compromisso, type Parcela } from "./finance";

/**
 * For a set of commitments:
 * - aPagar: what is still unpaid this month plus every overdue installment from earlier months
 *   (0 means "all up to date");
 * - vencidas: how many unpaid installments are past their due day;
 * - previsao: everything due next month, shown as a forecast.
 */
export function resumoTopico(comps: Compromisso[], parcelas: Parcela[], hoje: string) {
  const ids = new Set(comps.filter((c) => !c.encerrado).map((c) => c.id));
  const ps = parcelas.filter((p) => ids.has(p.compromisso_id));
  const mes = hoje.slice(0, 7);
  const d = new Date(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)), 1);
  const proxMes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const abertas = ps.filter((p) => p.situacao !== "paga" && p.vencimento.slice(0, 7) <= mes);
  const aPagar = abertas.reduce((s, p) => s + Number(p.valor), 0);
  const atrasadas = abertas.filter((p) => p.vencimento < hoje);
  const vencidas = atrasadas.length;
  const valorVencido = atrasadas.reduce((s, p) => s + Number(p.valor), 0);
  const mesesVencidos = [...new Set(atrasadas.map((p) => p.vencimento.slice(0, 7)))].sort();
  const previsao = ps.filter((p) => p.vencimento.startsWith(proxMes)).reduce((s, p) => s + Number(p.valor), 0);
  return { aPagar, vencidas, valorVencido, mesesVencidos, atraso: vencidas > 0, proxMes, previsao };
}

/** Month name, with the year when it is not the current one. */
export function nomeMes(mes: string, hoje: string) {
  const [a, m] = mes.split("-").map(Number) as [number, number];
  const opts: Intl.DateTimeFormatOptions = a === Number(hoje.slice(0, 4)) ? { month: "long" } : { month: "long", year: "numeric" };
  return new Date(a, m - 1, 1).toLocaleDateString(getLocale(), opts);
}

/** "Previsão para janeiro" — the forecast is always for next month, so the year is left out. */
export const rotuloPrevisao = (mes: string, _hoje?: string) => t("topico.previsao", { m: nomeMes(mes, mes) });

/** "set, out, nov" — short month names of the overdue months. */
export const mesesCurtos = (meses: string[]) => meses.map((m) => new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1, 1)
  .toLocaleDateString(getLocale(), { month: "short" }).replace(".", "")).join(", ");

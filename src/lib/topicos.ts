import { t } from "./i18n";
import { getLocale } from "./locale";
import { situacaoEfetiva, type Compromisso, type Parcela } from "./finance";

/**
 * For a set of commitments: the earliest month that still has unpaid installments,
 * how much is unpaid in that month, and whether any installment is overdue.
 * Months already fully paid are skipped, so the summary always points to what is still owed.
 */
export function resumoTopico(comps: Compromisso[], parcelas: Parcela[], hoje: string) {
  const ids = new Set(comps.filter((c) => !c.encerrado).map((c) => c.id));
  const abertas = parcelas.filter((p) => ids.has(p.compromisso_id) && p.situacao !== "paga");
  const mes = abertas.reduce<string | null>((m, p) => (m === null || p.vencimento.slice(0, 7) < m ? p.vencimento.slice(0, 7) : m), null);
  const aPagar = mes ? abertas.filter((p) => p.vencimento.startsWith(mes)).reduce((s, p) => s + Number(p.valor), 0) : 0;
  const atraso = abertas.some((p) => situacaoEfetiva(p, hoje) === "atrasada");
  return { aPagar, mes, atraso };
}

/** "A pagar em janeiro" (adds the year when it is not the current one), or "Tudo pago". */
export function rotuloAPagar(mes: string | null, hoje: string) {
  if (!mes) return t("topico.tudoPago");
  const [a, m] = mes.split("-").map(Number) as [number, number];
  const opts: Intl.DateTimeFormatOptions = a === Number(hoje.slice(0, 4)) ? { month: "long" } : { month: "long", year: "numeric" };
  return t("topico.aPagarEm", { m: new Date(a, m - 1, 1).toLocaleDateString(getLocale(), opts) });
}

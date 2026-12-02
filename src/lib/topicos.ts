import { situacaoEfetiva, type Compromisso, type Parcela } from "./finance";

/** Amount still to pay this month and whether any installment is overdue, for a set of commitments. */
export function resumoTopico(comps: Compromisso[], parcelas: Parcela[], hoje: string) {
  const ids = new Set(comps.filter((c) => !c.encerrado).map((c) => c.id));
  const ps = parcelas.filter((p) => ids.has(p.compromisso_id));
  const mes = hoje.slice(0, 7);
  const aPagar = ps.filter((p) => p.situacao !== "paga" && p.vencimento.startsWith(mes)).reduce((s, p) => s + Number(p.valor), 0);
  const atraso = ps.some((p) => situacaoEfetiva(p, hoje) === "atrasada");
  return { aPagar, atraso };
}

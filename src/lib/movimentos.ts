import type { Mov } from "@/components/cifra/Items";
import { entradaNoDia, situacaoEfetiva, type Compromisso, type Entrada, type Parcela } from "./finance";

export function movimentosDoDia(iso: string, parcelas: Parcela[], comps: Compromisso[], entradas: Entrada[]): Mov[] {
  const byId = new Map(comps.map((c) => [c.id, c]));
  const out: Mov[] = parcelas.filter((p) => p.vencimento === iso && !byId.get(p.compromisso_id)?.encerrado).map((p) => {
    const c = byId.get(p.compromisso_id);
    return { key: "p" + p.id, tipo: "out", titulo: c?.nome ?? "Compromisso", sub: `${c?.destinatario ? c.destinatario + " · " : ""}Parcela ${p.numero}/${c?.total_parcelas ?? "?"}`, valor: Number(p.valor), data: iso, situacao: situacaoEfetiva(p), compromissoId: p.compromisso_id };
  });
  entradas.filter((e) => entradaNoDia(e, iso)).forEach((e) => out.push({ key: "e" + e.id + iso, tipo: "in", titulo: e.descricao, sub: e.recorrente ? "Todo mês" : undefined, valor: Number(e.valor), data: iso }));
  return out;
}

import { faturas, type Cartao } from "./cartao";
import { fromISO, gerarVencimentos, toISO, type Avulso, type Compromisso, type Confirmacao, type Entrada, type Parcela } from "./finance";

/**
 * One movement on the calendar.
 * `prevista` is the planned day; `data` is where it really lands: the day it was paid or received
 * once confirmed, otherwise the planned day.
 */
export type ItemAgenda = {
  key: string; tipo: "ent" | "av" | "comp" | "inv" | "cart"; ref: string; titulo: string; sub?: string | undefined;
  /** Real amount once confirmed, otherwise the planned one. */
  valor: number; previsto: number; prevista: string; data: string; confirmado: boolean; confId?: string | undefined; compromissoId?: string | undefined;
};

/** Key of the category that marks a one-off payment as an investment. */
export const CHAVE_INVEST = "investimento";

const dias = (a: string, b: string) => Math.round((fromISO(a).getTime() - fromISO(b).getTime()) / 864e5);
const ultimoDia = (a: number, m: number) => new Date(a, m + 1, 0).getDate();

/** Planned days of an income between `de` and `ate` (a recurring one repeats monthly on the same day). */
export function previstasEntrada(e: Entrada, de: string, ate: string): string[] {
  if (!e.recorrente) return [e.data_recebimento];
  const base = fromISO(e.data_recebimento), ini = fromISO(de), fim = fromISO(ate);
  const out: string[] = [];
  for (let d = new Date(ini.getFullYear(), ini.getMonth() - 1, 1); d <= new Date(fim.getFullYear(), fim.getMonth() + 1, 1); d.setMonth(d.getMonth() + 1)) {
    const iso = toISO(new Date(d.getFullYear(), d.getMonth(), Math.min(base.getDate(), ultimoDia(d.getFullYear(), d.getMonth()))));
    if (iso >= e.data_recebimento) out.push(iso);
  }
  return out;
}

export function montarAgenda(o: {
  de: string; ate: string; desde?: string | null | undefined; ajustes?: Record<string, number> | null | undefined; cartoes?: Cartao[] | undefined; parcelas: Parcela[]; comps: Compromisso[]; entradas: Entrada[]; avulsos: Avulso[]; confs: Confirmacao[]; invCatId?: string | null | undefined;
}): ItemAgenda[] {
  const byComp = new Map(o.comps.map((c) => [c.id, c]));
  const out: ItemAgenda[] = [];
  for (const p of o.parcelas) {
    const c = byComp.get(p.compromisso_id); if (!c || c.encerrado) continue;
    const paga = p.situacao === "paga"; const conf = paga ? o.confs.find((x) => x.origem_id === p.id) : undefined;
    // Paid with no confirmation = paid before using the app: kept as a record in the commitment only,
    // never shown as an outflow in any month (the app only tracks money from the day the person started).
    if (paga && !conf) continue;
    out.push({ key: "p" + p.id, tipo: "comp", ref: p.id, titulo: c.nome, sub: `${p.numero}/${c.total_parcelas}`, valor: Number(conf?.valor ?? p.valor), previsto: Number(p.valor),
      prevista: p.vencimento, data: paga && p.data_pagamento ? p.data_pagamento : p.vencimento, confirmado: paga, compromissoId: c.id });
  }
  const confsDe = (id: string) => o.confs.filter((c) => c.origem_id === id);
  // Card purchases are not outflows by themselves: they show up as one bill per card, on its due date.
  const cardIds = new Set((o.cartoes ?? []).map((c) => c.id));
  for (const f of faturas(o.cartoes ?? [], o.avulsos, o.confs)) {
    out.push({ key: `f${f.cartao.id}${f.vencimento}`, tipo: "cart", ref: f.cartao.id, titulo: f.cartao.nome, sub: `${f.compras.length} compra(s)`,
      valor: f.valorPago ?? f.total, previsto: f.total, prevista: f.vencimento, data: f.pagaEm ?? f.vencimento, confirmado: f.paga, confId: f.confId });
  }
  for (const a of o.avulsos) {
    if (a.categoria_id && cardIds.has(a.categoria_id)) continue;
    const conf = confsDe(a.id)[0];
    out.push({ key: "a" + a.id, tipo: o.invCatId && a.categoria_id === o.invCatId ? "inv" : "av", ref: a.id, titulo: a.descricao, valor: Number(conf?.valor ?? a.valor), previsto: Number(a.valor),
      prevista: a.data, data: conf?.data ?? a.data, confirmado: !!conf, confId: conf?.id });
  }
  for (const e of o.entradas) {
    const livres = confsDe(e.id).filter((c) => c.tipo === "entrada");
    // A repeating income can skip one month ("x:<id>:<yyyy-mm>") or stop from a day on ("fim:<id>" = yyyymmdd).
    const fim = o.ajustes?.[`fim:${e.id}`]; const fimIso = fim ? `${String(fim).slice(0, 4)}-${String(fim).slice(4, 6)}-${String(fim).slice(6, 8)}` : null;
    for (const prev of previstasEntrada(e, o.de, o.ate)) {
      if (e.recorrente && ((fimIso && prev >= fimIso) || o.ajustes?.[`x:${e.id}:${prev.slice(0, 7)}`])) continue;
      // A confirmation belongs to the nearest planned day within 15 days (any day for a one-time income).
      let melhor = -1;
      livres.forEach((c, i) => { const d = Math.abs(dias(c.data, prev)); if ((!e.recorrente || d <= 15) && (melhor < 0 || d < Math.abs(dias(livres[melhor]!.data, prev)))) melhor = i; });
      const conf = melhor >= 0 ? livres.splice(melhor, 1)[0] : undefined;
      out.push({ key: "e" + e.id + prev, tipo: "ent", ref: e.id, titulo: e.descricao, valor: Number(conf?.valor ?? e.valor), previsto: Number(e.valor),
        prevista: prev, data: conf?.data ?? prev, confirmado: !!conf, confId: conf?.id });
    }
  }
  const ini = o.desde && o.desde > o.de ? o.desde : o.de;
  return out.filter((x) => x.data >= ini && x.data <= o.ate);
}

/** Days to create for a repeated movement: once, `n` months, or "no end" (`null`, capped at `semFim` months). */
export function datasRepeticao(inicio: string, vezes: number | null, semFim = 120): string[] {
  return gerarVencimentos(inicio, fromISO(inicio).getDate(), vezes ?? semFim);
}

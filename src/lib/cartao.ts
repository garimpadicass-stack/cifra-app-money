import { fromISO, toISO, type Avulso, type Categoria, type Confirmacao } from "./finance";

/**
 * Credit cards, built on the existing tables (no database change):
 * - a card is a row in `categorias` with chave "cartao" and its name in `nome`;
 * - its settings live in perfil.gastos_mensais: "cl:<id>" limit, "cf:<id>" closing day, "cv:<id>" due day;
 * - a purchase is a row in `avulsos` with categoria_id = the card (an installment purchase is one row per month);
 * - a bill (fatura) groups the purchases of one cycle and is due on the card's due day; paying it is one
 *   confirmation with origem_id = the card id, so only the bill payment changes the balance.
 */
export const CHAVE_CARTAO = "cartao";
type G = Record<string, number> | null | undefined;

export type Cartao = { id: string; nome: string; limite: number; fechamento: number; vencimento: number };
export const cartoesDe = (cats: Categoria[], g: G): Cartao[] =>
  cats.filter((c) => c.chave === CHAVE_CARTAO).map((c) => ({
    id: c.id, nome: c.nome ?? "Cartão",
    limite: Number(g?.[`cl:${c.id}`] ?? 0), fechamento: Number(g?.[`cf:${c.id}`] ?? 1), vencimento: Number(g?.[`cv:${c.id}`] ?? 10),
  }));

const diaNoMes = (a: number, m: number, d: number) => toISO(new Date(a, m, Math.min(d, new Date(a, m + 1, 0).getDate())));

/**
 * Due date of the bill a purchase falls into: purchases up to the closing day go into the bill that closes
 * that month; later ones go to the next. The bill is due on the due day after its closing day.
 */
export function vencimentoFatura(compra: string, c: Pick<Cartao, "fechamento" | "vencimento">): string {
  const d = fromISO(compra);
  let a = d.getFullYear(), m = d.getMonth();
  if (d.getDate() > Math.min(c.fechamento, new Date(a, m + 1, 0).getDate())) m++;
  if (c.vencimento <= c.fechamento) m++;
  const x = new Date(a, m, 1); a = x.getFullYear(); m = x.getMonth();
  return diaNoMes(a, m, c.vencimento);
}

export type Fatura = { cartao: Cartao; vencimento: string; compras: Avulso[]; total: number; paga: boolean; confId?: string | undefined; valorPago?: number | undefined; pagaEm?: string | undefined };

const dias = (a: string, b: string) => Math.round((fromISO(a).getTime() - fromISO(b).getTime()) / 864e5);

/** Every bill of every card, oldest first, each matched with its payment (a card confirmation within 20 days of the due date). */
export function faturas(cartoes: Cartao[], avulsos: Avulso[], confs: Confirmacao[]): Fatura[] {
  const out: Fatura[] = [];
  for (const c of cartoes) {
    const por = new Map<string, Avulso[]>();
    for (const a of avulsos) if (a.categoria_id === c.id) { const v = vencimentoFatura(a.data, c); por.set(v, [...(por.get(v) ?? []), a]); }
    const livres = confs.filter((x) => x.origem_id === c.id);
    for (const v of [...por.keys()].sort()) {
      let melhor = -1;
      livres.forEach((x, i) => { const d = Math.abs(dias(x.data, v)); if (d <= 20 && (melhor < 0 || d < Math.abs(dias(livres[melhor]!.data, v)))) melhor = i; });
      const conf = melhor >= 0 ? livres.splice(melhor, 1)[0] : undefined;
      const compras = por.get(v)!;
      out.push({ cartao: c, vencimento: v, compras, total: Math.round(compras.reduce((s, a) => s + Number(a.valor), 0) * 100) / 100,
        paga: !!conf, confId: conf?.id, valorPago: conf ? Number(conf.valor) : undefined, pagaEm: conf?.data });
    }
  }
  return out;
}

/** Limit in use = everything in bills not paid yet. */
export const limiteUsado = (c: Cartao, fs: Fatura[]) => fs.filter((f) => f.cartao.id === c.id && !f.paga).reduce((s, f) => s + f.total, 0);

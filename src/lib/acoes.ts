import { supabase } from "./supabase";
import { CHAVE_INVEST, datasRepeticao, type ItemAgenda } from "./agenda";
import type { Categoria, Perfil } from "./finance";

const ok = <T extends { error: { message: string } | null }>(r: T) => { if (r.error) throw new Error(r.error.message); return r; };

/** Id of the hidden "investment" category, created the first time it is needed. */
export function invCategoriaId(cats: Categoria[]) { return cats.find((c) => c.chave === CHAVE_INVEST)?.id ?? null; }
async function garantirInvCategoria(cats: Categoria[]): Promise<string> {
  const id = invCategoriaId(cats); if (id) return id;
  const r = ok(await supabase.from("categorias").insert({ chave: CHAVE_INVEST }).select("id").single());
  return (r.data as { id: string }).id;
}

async function somarInvestido(perfil: Perfil | null | undefined, delta: number) {
  if (!perfil) return;
  ok(await supabase.from("perfis").update({ investimentos: Math.max(0, Number(perfil.investimentos ?? 0) + delta) }).eq("user_id", perfil.user_id));
}

/** Marks a movement as really paid / received / invested on `data`. Only confirmed movements change the balance. */
export async function confirmar(it: ItemAgenda, data: string, perfil?: Perfil | null, valorReal = it.valor) {
  if (it.tipo === "comp") {
    ok(await supabase.from("parcelas").update({ situacao: "paga", data_pagamento: data }).eq("id", it.ref));
    ok(await supabase.from("confirmacoes").delete().eq("origem_id", it.ref));
    ok(await supabase.from("confirmacoes").insert({ tipo: "saida", origem_id: it.ref, data, valor: valorReal }));
    return;
  }
  ok(await supabase.from("confirmacoes").insert({ tipo: it.tipo === "ent" ? "entrada" : "saida", origem_id: it.ref, data, valor: valorReal }));
  if (it.tipo === "inv") await somarInvestido(perfil, valorReal);
}

export async function desfazer(it: ItemAgenda, perfil?: Perfil | null) {
  if (it.tipo === "comp") {
    ok(await supabase.from("parcelas").update({ situacao: "pendente", data_pagamento: null }).eq("id", it.ref));
    ok(await supabase.from("confirmacoes").delete().eq("origem_id", it.ref));
    return;
  }
  if (it.confId) ok(await supabase.from("confirmacoes").delete().eq("id", it.confId));
  if (it.tipo === "inv") await somarInvestido(perfil, -it.valor);
}

export type NovoMov = { tipo: ItemAgenda["tipo"]; descricao: string; valor: number; data: string; vezes: number | null; topicoId?: string | null };

/** Registers a new movement starting on `data`: once (vezes = 1), for n months, or with no end (vezes = null). */
export async function registrar(n: NovoMov, cats: Categoria[]) {
  const datas = datasRepeticao(n.data, n.vezes);
  if (n.tipo === "ent") {
    const rows = n.vezes === null ? [{ descricao: n.descricao, valor: n.valor, data_recebimento: n.data, recorrente: true }]
      : datas.map((d) => ({ descricao: n.descricao, valor: n.valor, data_recebimento: d, recorrente: false }));
    ok(await supabase.from("entradas").insert(rows)); return;
  }
  if (n.tipo === "av" || n.tipo === "inv") {
    const categoria_id = n.tipo === "inv" ? await garantirInvCategoria(cats) : null;
    ok(await supabase.from("avulsos").insert(datas.map((d) => ({ descricao: n.descricao, valor: n.valor, data: d, categoria_id })))); return;
  }
  const r = ok(await supabase.from("compromissos").insert({ nome: n.descricao, destinatario: null, valor_parcela: n.valor, total_parcelas: datas.length,
    dia_vencimento: Number(n.data.slice(8, 10)), data_inicio: n.data, data_termino: datas.at(-1)!, observacoes: null, topico_id: n.topicoId || null }).select("id").single());
  const id = (r.data as { id: string }).id;
  ok(await supabase.from("parcelas").insert(datas.map((v, i) => ({ compromisso_id: id, numero: i + 1, vencimento: v, valor: n.valor, situacao: "pendente" }))));
}

/**
 * Deletes a movement registered by mistake. One-off / investment / income: that record only
 * (a "no end" income is a single record, so the whole series goes). Bill: the whole commitment with all its installments.
 */
export async function excluir(it: ItemAgenda, perfil?: Perfil | null) {
  if (it.tipo === "comp" && it.compromissoId) {
    const { data } = ok(await supabase.from("parcelas").select("id").eq("compromisso_id", it.compromissoId));
    const ids = ((data ?? []) as { id: string }[]).map((p) => p.id);
    if (ids.length) {
      ok(await supabase.from("confirmacoes").delete().in("origem_id", ids));
      ok(await supabase.from("comprovantes").delete().in("parcela_id", ids));
      ok(await supabase.from("parcelas").delete().eq("compromisso_id", it.compromissoId));
    }
    ok(await supabase.from("compromissos").delete().eq("id", it.compromissoId));
    return;
  }
  ok(await supabase.from("confirmacoes").delete().eq("origem_id", it.ref));
  if (it.tipo === "inv" && it.confirmado) await somarInvestido(perfil, -it.valor);
  ok(await supabase.from(it.tipo === "ent" ? "entradas" : "avulsos").delete().eq("id", it.ref));
}

/** Edits a registered movement's name, planned amount and planned day (a bill is edited on its own page). */
export async function editar(it: ItemAgenda, n: { descricao: string; valor: number; data: string }) {
  if (it.tipo === "ent") {
    // For an income that repeats every month, the day moves for the whole series.
    ok(await supabase.from("entradas").update({ descricao: n.descricao, valor: n.valor, data_recebimento: n.data }).eq("id", it.ref)); return;
  }
  if (it.tipo === "av" || it.tipo === "inv") {
    ok(await supabase.from("avulsos").update({ descricao: n.descricao, valor: n.valor, data: n.data }).eq("id", it.ref));
  }
}

import { supabase } from "./supabase";
import { CHAVE_INVEST, datasRepeticao, type ItemAgenda } from "./agenda";
import { todayISO, type Categoria, type Perfil } from "./finance";
import { isoParaNum } from "./diario";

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

export type NovoMov = { tipo: ItemAgenda["tipo"]; descricao: string; valor: number; data: string; vezes: number | null; topicoId?: string | null; cartaoId?: string | null };

/** Registers a new movement starting on `data`: once (vezes = 1), for n months, or with no end (vezes = null). */
export async function registrar(n: NovoMov, cats: Categoria[]) {
  const datas = datasRepeticao(n.data, n.vezes);
  if (n.tipo === "ent") {
    const rows = n.vezes === null ? [{ descricao: n.descricao, valor: n.valor, data_recebimento: n.data, recorrente: true }]
      : datas.map((d) => ({ descricao: n.descricao, valor: n.valor, data_recebimento: d, recorrente: false }));
    ok(await supabase.from("entradas").insert(rows)); return;
  }
  if (n.tipo === "cart") {
    // Card purchase: once = cash, N = split in N monthly installments (the amount typed is the total),
    // "no end" = a monthly subscription for 10 years. Nothing leaves the balance until the bill is paid.
    if (!n.cartaoId) throw new Error("Escolha o cartão.");
    const parcelas = n.vezes ?? null; const qtd = datas.length;
    const v = parcelas && parcelas > 1 ? Math.round((n.valor / parcelas) * 100) / 100 : n.valor;
    ok(await supabase.from("avulsos").insert(datas.map((d, i) => ({ descricao: parcelas && parcelas > 1 ? `${n.descricao} (${i + 1}/${qtd})` : n.descricao, valor: v, data: d, categoria_id: n.cartaoId }))));
    return;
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

export type ModoExcluir = "este" | "proximos" | "todos";

/**
 * Deletes a movement registered by mistake (or that will not happen, e.g. a salary not received on vacation).
 * - "este": only this one (a month skipped for a repeating income, one installment of a bill);
 * - "proximos": this one and every later one of the same series;
 * - "todos": the whole series (the whole bill, the whole repeating income).
 * A series registered "for N months" is N records with the same name, amount and kind.
 */
export async function excluir(it: ItemAgenda, modo: ModoExcluir, perfil?: Perfil | null) {
  if (it.tipo === "cart") return; // purchases are deleted on the Cards screen
  if (it.tipo === "comp" && it.compromissoId) {
    const { data } = ok(await supabase.from("parcelas").select("id,vencimento").eq("compromisso_id", it.compromissoId));
    const todas = (data ?? []) as { id: string; vencimento: string }[];
    const alvo = modo === "todos" ? todas : modo === "este" ? todas.filter((p) => p.id === it.ref) : todas.filter((p) => p.vencimento >= it.prevista);
    const ids = alvo.map((p) => p.id);
    if (ids.length) {
      ok(await supabase.from("confirmacoes").delete().in("origem_id", ids));
      ok(await supabase.from("comprovantes").delete().in("parcela_id", ids));
      ok(await supabase.from("parcelas").delete().in("id", ids));
    }
    if (ids.length === todas.length) ok(await supabase.from("compromissos").delete().eq("id", it.compromissoId));
    return;
  }
  if (it.tipo === "ent") {
    const { data } = ok(await supabase.from("entradas").select("*").eq("id", it.ref).single());
    const e = data as { id: string; descricao: string; valor: number; data_recebimento: string; recorrente: boolean };
    if (e.recorrente && modo !== "todos") {
      // Keep the series; remember the skipped month or the stop date in the profile.
      if (it.confId) ok(await supabase.from("confirmacoes").delete().eq("id", it.confId));
      if (modo === "proximos" && it.prevista <= e.data_recebimento) { await excluir(it, "todos", perfil); return; }
      if (!perfil) return;
      const g = { ...(perfil.gastos_mensais ?? {}) };
      if (modo === "este") g[`x:${e.id}:${it.prevista.slice(0, 7)}`] = 1; else g[`fim:${e.id}`] = Number(it.prevista.replace(/-/g, ""));
      ok(await supabase.from("perfis").update({ gastos_mensais: g }).eq("user_id", perfil.user_id));
      return;
    }
    const ids = e.recorrente || modo === "este" ? [e.id] : await irmaos("entradas", "data_recebimento", e.descricao, e.valor, modo === "todos" ? null : e.data_recebimento);
    ok(await supabase.from("confirmacoes").delete().in("origem_id", ids));
    ok(await supabase.from("entradas").delete().in("id", ids));
    return;
  }
  const { data } = ok(await supabase.from("avulsos").select("*").eq("id", it.ref).single());
  const a = data as { id: string; descricao: string; valor: number; data: string; categoria_id: string | null };
  const ids = modo === "este" ? [a.id] : await irmaos("avulsos", "data", a.descricao, a.valor, modo === "todos" ? null : a.data, a.categoria_id);
  if (it.tipo === "inv") {
    const { data: cs } = ok(await supabase.from("confirmacoes").select("valor").in("origem_id", ids));
    const total = ((cs ?? []) as { valor: number }[]).reduce((s2, c) => s2 + Number(c.valor), 0);
    if (total) await somarInvestido(perfil, -total);
  }
  ok(await supabase.from("confirmacoes").delete().in("origem_id", ids));
  ok(await supabase.from("avulsos").delete().in("id", ids));
}

/** Records of the same series: same name and amount (and category), from `desde` on (or all when null). */
async function irmaos(tabela: "entradas" | "avulsos", campoData: string, descricao: string, valor: number, desde: string | null, categoria?: string | null) {
  let q = supabase.from(tabela).select("id").eq("descricao", descricao).eq("valor", valor);
  if (tabela === "entradas") q = q.eq("recorrente", false);
  if (tabela === "avulsos") q = categoria ? q.eq("categoria_id", categoria) : q.is("categoria_id", null);
  if (desde) q = q.gte(campoData, desde);
  const { data } = ok(await q);
  return ((data ?? []) as { id: string }[]).map((x) => x.id);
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

/** Creates a card (a hidden category) and saves its limit, closing and due days in the profile. */
export async function salvarCartao(perfil: Perfil, c: { id?: string; nome: string; limite: number; fechamento: number; vencimento: number }) {
  let id = c.id;
  if (id) ok(await supabase.from("categorias").update({ nome: c.nome }).eq("id", id));
  else { const r = ok(await supabase.from("categorias").insert({ chave: "cartao", nome: c.nome }).select("id").single()); id = (r.data as { id: string }).id; }
  const g = { ...(perfil.gastos_mensais ?? {}), [`cl:${id}`]: c.limite, [`cf:${id}`]: c.fechamento, [`cv:${id}`]: c.vencimento };
  ok(await supabase.from("perfis").update({ gastos_mensais: g }).eq("user_id", perfil.user_id));
  return id!;
}
export async function excluirCartao(id: string) {
  ok(await supabase.from("confirmacoes").delete().eq("origem_id", id));
  ok(await supabase.from("avulsos").delete().eq("categoria_id", id));
  ok(await supabase.from("categorias").delete().eq("id", id));
}

/** Creates or updates a voucher; its monthly credit is kept in the profile. */
export async function salvarBeneficio(perfil: Perfil, b: { id?: string; nome: string; valor: number; dia: number }) {
  let id = b.id;
  if (id) { const r = await supabase.from("categorias").update({ nome: b.nome }).eq("id", id); if (r.error) throw r.error; }
  else { const r = await supabase.from("categorias").insert({ chave: "beneficio", nome: b.nome }).select("id").single(); if (r.error) throw r.error; id = (r.data as { id: string }).id; }
  const g = perfil.gastos_mensais ?? {};
  const novo = { ...g, [`bv:${id}`]: b.valor, [`bd:${id}`]: b.dia, [`bi:${id}`]: Number(g[`bi:${id}`] ?? isoParaNum(todayISO())) };
  const r = await supabase.from("perfis").update({ gastos_mensais: novo }).eq("user_id", perfil.user_id); if (r.error) throw r.error;
}
/** A spend ("S") or extra credit ("E") on a voucher. */
export async function lancarBeneficio(id: string, tipo: "E" | "S", descricao: string, valor: number, data: string) {
  const r = await supabase.from("gastos_diarios").insert({ categoria_id: id, valor, data, descricao: `${tipo}|${descricao}` }); if (r.error) throw r.error;
}


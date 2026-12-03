import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Pencil } from "lucide-react";
import { PageHeader } from "@/components/cifra/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase";
import { useCompromissos, useConfirmacoes, useEntradas, useParcelas, usePerfil, useRefresh, useReservas } from "@/lib/queries";
import { saldoConfirmado } from "@/lib/rules";
import { entradaNoDia, formatBRL, formatDate, formatLongDate, situacaoEfetiva, todayISO, type Entrada, type Parcela } from "@/lib/finance";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Hoje · Cifra App" }, { name: "description", content: "Saldo atual, parcelas e entradas de hoje e do mês." }, { property: "og:title", content: "Hoje · Cifra App" }, { property: "og:description", content: "Saldo atual, parcelas e entradas do mês." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Hoje,
});

function saudacao(nome: string) {
  const h = new Date().getHours();
  return t(h < 12 ? "greet.morning" : h < 18 ? "greet.afternoon" : "greet.evening", { nome });
}

function Hoje() {
  const { data: parcelas = [] } = useParcelas(); const { data: comps = [] } = useCompromissos(); const { data: entradas = [] } = useEntradas();
  const { data: confs = [] } = useConfirmacoes(); const { data: perfil } = usePerfil(); const { data: reservas = [] } = useReservas();
  const refresh = useRefresh();
  const hoje = todayISO(); const mes = hoje.slice(0, 7);
  const saldo = saldoConfirmado(confs);
  const ativos = new Set(comps.filter((c) => !c.encerrado).map((c) => c.id));
  const nomeComp = (p: Parcela) => comps.find((c) => c.id === p.compromisso_id)?.nome ?? "";
  const parcHoje = parcelas.filter((p) => p.vencimento === hoje && ativos.has(p.compromisso_id));
  const entHoje = entradas.filter((e) => entradaNoDia(e, hoje));
  const parcMes = parcelas.filter((p) => p.vencimento.startsWith(mes) && ativos.has(p.compromisso_id));
  const dias = Array.from({ length: 31 }, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`);
  const entMes = entradas.flatMap((e) => dias.filter((d) => entradaNoDia(e, d)).map((d) => ({ e, d })));
  const confirmado = (id: string, d: string) => confs.some((c) => c.origem_id === id && c.data === d);
  const emerg = reservas.find((r) => /emerg/i.test(r.nome));

  async function confEntrada(e: Entrada) {
    const { error } = await supabase.from("confirmacoes").insert({ tipo: "entrada", origem_id: e.id, data: hoje, valor: Number(e.valor) });
    if (error) return void toast.error(error.message); refresh();
  }
  async function confParcela(p: Parcela) {
    const { error } = await supabase.from("parcelas").update({ situacao: "paga", data_pagamento: hoje }).eq("id", p.id);
    if (error) return void toast.error(error.message);
    const r = await supabase.from("confirmacoes").insert({ tipo: "saida", origem_id: p.id, data: hoje, valor: Number(p.valor) });
    if (r.error) toast.error(r.error.message); refresh();
  }

  return (
    <>
      <PageHeader title={saudacao(perfil?.apelido ?? "")} subtitle={formatLongDate(new Date())} />
      <div className="-mt-5 space-y-4 px-4">
        <section className="card-soft p-4">
          <p className="text-xs text-muted-foreground">{t("home.saldo")}</p>
          <p className={cn("mt-1 text-3xl font-bold tabular-nums", saldo < 0 ? "text-expense" : "text-foreground")}>{saldo < 0 ? "− " : ""}{formatBRL(Math.abs(saldo))}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t("h.saldoInfo")}</p>
        </section>
        {parcHoje.length > 0 && <Bloco titulo={t("h.parcHoje")}>{parcHoje.map((p) => (
          <Linha key={p.id} titulo={nomeComp(p)} sub={`${p.numero}`} valor={Number(p.valor)} dir="out" ok={p.situacao === "paga"} onOk={() => confParcela(p)} />))}</Bloco>}
        {entHoje.length > 0 && <Bloco titulo={t("h.entHoje")}>{entHoje.map((e) => (
          <Linha key={e.id} titulo={e.descricao} valor={Number(e.valor)} dir="in" ok={confirmado(e.id, hoje)} onOk={() => confEntrada(e)} />))}</Bloco>}
        <Bloco titulo={t("h.parcMes")} total={parcMes.reduce((s, p) => s + Number(p.valor), 0)} dir="out">
          {!parcMes.length && <Vazio />}
          {parcMes.map((p) => <Linha key={p.id} titulo={nomeComp(p)} sub={`${formatDate(p.vencimento)} · ${t(`status.${situacaoEfetiva(p, hoje)}`)}`} valor={Number(p.valor)} dir="out" />)}
        </Bloco>
        <Bloco titulo={t("h.entMes")} total={entMes.reduce((s, x) => s + Number(x.e.valor), 0)} dir="in">
          {!entMes.length && <Vazio />}
          {entMes.map(({ e, d }) => <Linha key={e.id + d} titulo={e.descricao} sub={formatDate(d)} valor={Number(e.valor)} dir="in" ok={confirmado(e.id, d)} />)}
        </Bloco>
        <div className="grid grid-cols-2 gap-3">
          <Link to="/reservas" className="card-soft p-4"><p className="text-xs text-muted-foreground">{t("h.emerg")}</p><p className="mt-1 text-lg font-bold tabular-nums">{formatBRL(Number(emerg?.guardado ?? 0))}</p></Link>
          <Investimentos valor={Number(perfil?.investimentos ?? 0)} userId={perfil?.user_id} />
        </div>
      </div>
    </>
  );
}

function Vazio() { return <p className="py-3 text-sm text-muted-foreground">{t("h.nadaMes")}</p>; }
function Bloco({ titulo, total, dir, children }: { titulo: string; total?: number; dir?: "in" | "out"; children: React.ReactNode }) {
  return (
    <section className="card-soft px-4 pt-4 pb-1">
      <h2 className="flex justify-between font-semibold"><span>{titulo}</span>{total != null && total > 0 && <span className={cn("tabular-nums", dir === "in" ? "text-income" : "text-expense")}>{dir === "in" ? "+" : "−"} {formatBRL(total)}</span>}</h2>
      <div className="divide-y">{children}</div>
    </section>
  );
}
function Linha({ titulo, sub, valor, dir, ok, onOk }: { titulo: string; sub?: string; valor: number; dir: "in" | "out"; ok?: boolean; onOk?: () => void }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1"><p className="truncate font-medium">{titulo}</p>{sub && <p className="text-xs text-muted-foreground">{sub}</p>}</div>
      <span className={cn("font-semibold tabular-nums", dir === "in" ? "text-income" : "text-expense")}>{dir === "in" ? "+" : "−"} {formatBRL(valor)}</span>
      {onOk && (ok ? <span className="flex items-center gap-1 text-xs text-income"><Check className="size-4" />{t("h.confirmado")}</span>
        : <Button size="sm" onClick={onOk}>{t("h.confirmar")}</Button>)}
    </div>
  );
}
function Investimentos({ valor, userId }: { valor: number; userId: string | undefined }) {
  const refresh = useRefresh(); const [edit, setEdit] = useState(false); const [v, setV] = useState("");
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); const n = Number(v.replace(",", "."));
    if (!(n >= 0) || !userId) return void toast.error(t("common.valorInvalido"));
    const { error } = await supabase.from("perfis").update({ investimentos: n }).eq("user_id", userId);
    if (error) return void toast.error(error.message); setEdit(false); refresh();
  }
  return (
    <div className="card-soft p-4">
      <p className="flex items-center justify-between text-xs text-muted-foreground">{t("h.invest")}
        <button type="button" aria-label={t("common.editar")} onClick={() => { setV(String(valor)); setEdit(!edit); }}><Pencil className="size-3.5" /></button></p>
      {edit ? <form onSubmit={salvar} className="mt-1 flex gap-1"><Input autoFocus inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} className="h-8" /><Button size="sm" type="submit"><Check className="size-4" /></Button></form>
        : <p className="mt-1 text-lg font-bold tabular-nums">{formatBRL(valor)}</p>}
    </div>
  );
}

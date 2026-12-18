import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { PageHeader } from "@/components/cifra/AppShell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { useCompromissos, useConfirmacoes, useEntradas, useParcelas, usePerfil, useRefresh, useReservas } from "@/lib/queries";
import { saldoConfirmado } from "@/lib/rules";
import { entradaNoDia, formatBRL, formatLongDate, todayISO, type Entrada, type Parcela } from "@/lib/finance";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Hoje · Cifra App" }, { name: "description", content: "Saldo atual, saídas e entradas de hoje." }, { property: "og:title", content: "Hoje · Cifra App" }, { property: "og:description", content: "Saldo atual, saídas e entradas de hoje." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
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
  const hoje = todayISO();
  const saldo = saldoConfirmado(confs);
  const ativos = new Set(comps.filter((c) => !c.encerrado).map((c) => c.id));
  const nomeComp = (p: Parcela) => comps.find((c) => c.id === p.compromisso_id)?.nome ?? "";
  const parcHoje = parcelas.filter((p) => p.vencimento === hoje && ativos.has(p.compromisso_id));
  const entHoje = entradas.filter((e) => entradaNoDia(e, hoje));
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
        <Bloco titulo={t("h.parcHoje")}>
          {!parcHoje.length && <Vazio />}
          {parcHoje.map((p) => (
            <Linha key={p.id} titulo={nomeComp(p)} sub={`${p.numero}`} valor={Number(p.valor)} dir="out" ok={p.situacao === "paga"} okLabel={t("h.pago")} onOk={() => confParcela(p)} />))}
        </Bloco>
        <Bloco titulo={t("h.entHoje")}>
          {!entHoje.length && <Vazio />}
          {entHoje.map((e) => (
            <Linha key={e.id} titulo={e.descricao} valor={Number(e.valor)} dir="in" ok={confirmado(e.id, hoje)} okLabel={t("h.recebido")} onOk={() => confEntrada(e)} />))}
        </Bloco>
        <div className="grid grid-cols-2 gap-3">
          <Link to="/reservas" className="card-soft p-4"><p className="text-xs text-muted-foreground">{t("h.emerg")}</p><p className="mt-1 text-lg font-bold tabular-nums">{formatBRL(Number(emerg?.guardado ?? 0))}</p></Link>
          <Investimentos valor={Number(perfil?.investimentos ?? 0)} />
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
function Linha({ titulo, sub, valor, dir, ok, okLabel, onOk }: { titulo: string; sub?: string; valor: number; dir: "in" | "out"; ok?: boolean; okLabel?: string; onOk?: () => void }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1"><p className="truncate font-medium">{titulo}</p>{sub && <p className="text-xs text-muted-foreground">{sub}</p>}</div>
      <span className={cn("font-semibold tabular-nums", dir === "in" ? "text-income" : "text-expense")}>{dir === "in" ? "+" : "−"} {formatBRL(valor)}</span>
      {onOk && (ok ? <span className="flex items-center gap-1 text-xs text-income"><Check className="size-4" />{okLabel ?? t("h.confirmado")}</span>
        : <Button size="sm" onClick={onOk}>{t("h.confirmar")}</Button>)}
    </div>
  );
}
function Investimentos({ valor }: { valor: number }) {
  return (
    <div className="card-soft p-4">
      <p className="text-xs text-muted-foreground">{t("h.invest")}</p>
      <p className="mt-1 text-lg font-bold tabular-nums">{formatBRL(valor)}</p>
    </div>
  );
}

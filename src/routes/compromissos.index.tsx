import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { ChevronRight, FolderPlus } from "lucide-react";
import { AbasCompromissos, PageHeader } from "@/components/cifra/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase";
import { useCompromissos, useParcelas, useRefresh, useTopicos } from "@/lib/queries";
import { mesesCurtos, resumoTopico, rotuloPrevisao } from "@/lib/topicos";
import { formatBRL, todayISO } from "@/lib/finance";
import { t } from "@/lib/i18n";

export const Route = createFileRoute("/compromissos/")({
  head: () => ({ meta: [{ title: "Compromissos · Cifra App" }, { name: "description", content: "Seus compromissos organizados por tópicos." }, { property: "og:title", content: "Compromissos · Cifra App" }, { property: "og:description", content: "Seus compromissos organizados por tópicos." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Lista,
});

function Lista() {
  const { data: comps = [] } = useCompromissos(); const { data: parcelas = [] } = useParcelas(); const { data: topicos = [], isLoading } = useTopicos();
  const refresh = useRefresh(); const [nome, setNome] = useState(""); const [novo, setNovo] = useState(false);
  const hoje = todayISO();
  const ids = new Set(topicos.map((x) => x.id));
  const semTopico = comps.filter((c) => !c.topico_id || !ids.has(c.topico_id));
  const grupos = [...topicos.map((tp) => ({ id: tp.id, nome: tp.nome, cs: comps.filter((c) => c.topico_id === tp.id) })),
    ...(semTopico.length ? [{ id: "sem", nome: t("topico.sem"), cs: semTopico }] : [])];
  const [confirma, setConfirma] = useState(false);
  const ativos = new Set(comps.filter((c) => !c.encerrado).map((c) => c.id));
  const antigas = parcelas.filter((p) => ativos.has(p.compromisso_id) && p.situacao === "paga" && p.data_pagamento && p.data_pagamento.slice(0, 7) !== p.vencimento.slice(0, 7));
  async function ajustarTodas() {
    for (const p of antigas) {
      const { error } = await supabase.from("parcelas").update({ data_pagamento: p.vencimento }).eq("id", p.id);
      if (error) return void toast.error(error.message);
      await supabase.from("confirmacoes").delete().eq("origem_id", p.id);
    }
    toast.success(`${antigas.length} parcela(s) ajustada(s)`); setConfirma(false); refresh();
  }
  async function criar(e: React.FormEvent) {
    e.preventDefault(); if (!nome.trim()) return;
    const { error } = await supabase.from("topicos").insert({ nome: nome.trim() }); if (error) return void toast.error(error.message);
    setNome(""); setNovo(false); refresh();
  }
  return (
    <>
      <PageHeader title={t("nav.compromissos")} subtitle={t("topico.ativos", { n: topicos.length })} action={
        <Button onClick={() => setNovo(!novo)} className="rounded-full bg-mint text-mint-foreground hover:bg-mint/90"><FolderPlus />{t("topico.novo")}</Button>} />
      <div className="-mt-5 space-y-3 px-4">
        <AbasCompromissos atual="contas" />
        {novo && <form onSubmit={criar} className="card-soft flex gap-2 p-3"><Input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} placeholder={t("topico.ex")} aria-label={t("topico.nome")} /><Button type="submit">{t("common.salvar")}</Button></form>}
        {antigas.length > 0 && (
          <div className="card-soft space-y-2 border border-warning/40 p-4 text-sm">
            <p><span className="font-semibold">{antigas.length} parcela(s) pagas</span> foram marcadas num dia diferente do vencimento. Se elas foram pagas antes de você usar o app, ajuste: ficam só como registro de pagas e não contam como saída em nenhum mês nem no saldo.</p>
            {!confirma ? <Button size="sm" variant="secondary" onClick={() => setConfirma(true)}>Ajustar todas</Button>
              : <div className="flex gap-2"><Button size="sm" onClick={ajustarTodas}>Sim, ajustar {antigas.length}</Button><Button size="sm" variant="ghost" onClick={() => setConfirma(false)}>{t("common.cancelar")}</Button></div>}
            <p className="text-xs text-muted-foreground">Para escolher uma por uma, abra o compromisso.</p>
          </div>
        )}
        {isLoading && <p className="card-soft p-6 text-center text-sm text-muted-foreground">{t("common.carregando")}</p>}
        {!isLoading && !grupos.length && <p className="card-soft p-6 text-center text-sm text-muted-foreground">{t("topico.nenhum")}</p>}
        {grupos.map((g) => {
          const r = resumoTopico(g.cs, parcelas, hoje);
          return (
            <Link key={g.id} to="/compromissos/topico/$id" params={{ id: g.id }} className="card-soft block p-4">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{g.nome}</p>
                  <p className="text-xs text-muted-foreground">{t("topico.qtd", { n: g.cs.filter((c) => !c.encerrado).length })}</p>
                </div>
                <div className="shrink-0 text-right">
                  {r.valorVencido > 0 ? <><p className="text-xs text-muted-foreground">{t("topico.vencido")}</p><p className="font-semibold tabular-nums text-expense">− {formatBRL(r.valorVencido)}</p></>
                    : <p className="text-sm font-semibold text-income">✓ {t("topico.emDia")}</p>}
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </div>
              {(r.vencidas > 0 || r.previsao > 0) && (
                <div className="mt-2 flex items-center justify-between gap-2 border-t pt-2 text-[11px]">
                  <span className="font-semibold text-destructive">{r.vencidas > 0 ? `⚠ ${t("topico.vencidasCurto", { n: r.vencidas, m: mesesCurtos(r.mesesVencidos) })}` : ""}</span>
                  {r.previsao > 0 && <span className="ml-auto whitespace-nowrap text-muted-foreground">{rotuloPrevisao(r.proxMes, hoje)}: <span className="tabular-nums">− {formatBRL(r.previsao)}</span></span>}
                </div>
              )}
            </Link>
          );
        })}
      </div>
    </>
  );
}

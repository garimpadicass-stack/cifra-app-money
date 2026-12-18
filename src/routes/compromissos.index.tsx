import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { ChevronRight, FolderPlus } from "lucide-react";
import { PageHeader } from "@/components/cifra/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase";
import { useCompromissos, useParcelas, useRefresh, useTopicos } from "@/lib/queries";
import { resumoTopico, rotuloPrevisao } from "@/lib/topicos";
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
        {novo && <form onSubmit={criar} className="card-soft flex gap-2 p-3"><Input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} placeholder={t("topico.ex")} aria-label={t("topico.nome")} /><Button type="submit">{t("common.salvar")}</Button></form>}
        {isLoading && <p className="card-soft p-6 text-center text-sm text-muted-foreground">{t("common.carregando")}</p>}
        {!isLoading && !grupos.length && <p className="card-soft p-6 text-center text-sm text-muted-foreground">{t("topico.nenhum")}</p>}
        {grupos.map((g) => {
          const r = resumoTopico(g.cs, parcelas, hoje);
          return (
            <Link key={g.id} to="/compromissos/topico/$id" params={{ id: g.id }} className="card-soft flex items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{g.nome}</p>
                <p className="text-xs text-muted-foreground">{t("topico.qtd", { n: g.cs.filter((c) => !c.encerrado).length })}</p>
                {r.vencidas > 0 && <p className="mt-1 text-xs font-semibold text-destructive">⚠ {t("topico.vencidas", { n: r.vencidas })}</p>}
              </div>
              <div className="text-right">
                {r.aPagar > 0 ? <><p className="text-xs text-muted-foreground">{t("topico.faltaMes")}</p><p className="font-semibold tabular-nums text-expense">− {formatBRL(r.aPagar)}</p></>
                  : <p className="font-semibold text-income">✓ {t("topico.emDia")}</p>}
                {r.previsao > 0 && <p className="mt-0.5 text-[10px] text-muted-foreground">{rotuloPrevisao(r.proxMes, hoje)}: − {formatBRL(r.previsao)}</p>}
              </div>
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          );
        })}
      </div>
    </>
  );
}

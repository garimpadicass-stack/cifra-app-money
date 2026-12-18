import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { ChevronLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/cifra/AppShell";
import { CompromissoForm } from "@/components/cifra/CompromissoForm";
import { CompCard } from "@/components/cifra/CompCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase";
import { useCompromissos, useParcelas, useRefresh, useTopicos } from "@/lib/queries";
import { resumoTopico, rotuloPrevisao } from "@/lib/topicos";
import { formatBRL, todayISO } from "@/lib/finance";
import { t } from "@/lib/i18n";

export const Route = createFileRoute("/compromissos/topico/$id")({
  head: () => ({ meta: [{ title: "Tópico · Cifra App" }, { name: "description", content: "Compromissos deste tópico." }, { property: "og:title", content: "Tópico · Cifra App" }, { property: "og:description", content: "Compromissos deste tópico." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Topico,
});

function Topico() {
  const { id } = Route.useParams(); const nav = useNavigate(); const refresh = useRefresh();
  const { data: comps = [] } = useCompromissos(); const { data: parcelas = [] } = useParcelas(); const { data: topicos = [] } = useTopicos();
  const tp = topicos.find((x) => x.id === id); const sem = id === "sem";
  const ids = new Set(topicos.map((x) => x.id));
  const cs = sem ? comps.filter((c) => !c.topico_id || !ids.has(c.topico_id)) : comps.filter((c) => c.topico_id === id);
  const [open, setOpen] = useState(false); const [verEnc, setVerEnc] = useState(false);
  const [ren, setRen] = useState<string | null>(null);
  const r = resumoTopico(cs, parcelas, todayISO());
  const lista = cs.filter((c) => verEnc || !c.encerrado);
  async function renomear(e: React.FormEvent) {
    e.preventDefault(); if (!ren?.trim()) return;
    const { error } = await supabase.from("topicos").update({ nome: ren.trim() }).eq("id", id); if (error) return void toast.error(error.message);
    setRen(null); refresh();
  }
  async function excluir() {
    if (!confirm(t("topico.excluirConfirm"))) return;
    const { error } = await supabase.from("topicos").delete().eq("id", id); if (error) return void toast.error(error.message);
    refresh(); nav({ to: "/compromissos" });
  }
  return (
    <>
      <PageHeader title={sem ? t("topico.sem") : (tp?.nome ?? "…")} subtitle={`${r.aPagar > 0 ? `${t("topico.faltaMes")}: − ${formatBRL(r.aPagar)}` : `✓ ${t("topico.emDia")}`}${r.previsao > 0 ? ` · ${rotuloPrevisao(r.proxMes, todayISO())}: − ${formatBRL(r.previsao)}` : ""}`}
        back={<Link to="/compromissos" className="inline-flex items-center gap-1 text-sm opacity-80"><ChevronLeft className="size-4" />{t("common.voltar")}</Link>}
        action={<Button onClick={() => setOpen(true)} className="rounded-full bg-mint text-mint-foreground hover:bg-mint/90"><Plus />{t("common.novo")}</Button>} />
      <div className="-mt-5 space-y-3 px-4">
        {!sem && tp && (ren === null
          ? <div className="flex justify-end gap-1"><Button size="sm" variant="secondary" onClick={() => setRen(tp.nome)}><Pencil />{t("topico.renomear")}</Button><Button size="sm" variant="secondary" onClick={excluir} aria-label={t("common.excluir")}><Trash2 /></Button></div>
          : <form onSubmit={renomear} className="card-soft flex gap-2 p-3"><Input autoFocus value={ren} onChange={(e) => setRen(e.target.value)} aria-label={t("topico.nome")} /><Button type="submit">{t("common.salvar")}</Button></form>)}
        {r.vencidas > 0 && <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">⚠ {t("topico.vencidas", { n: r.vencidas })}</p>}
        {!lista.length && <p className="card-soft p-6 text-center text-sm text-muted-foreground">{t("topico.vazio")}</p>}
        {lista.map((c) => <CompCard key={c.id} c={c} parcelas={parcelas} />)}
        {cs.some((c) => c.encerrado) && <Button variant="ghost" className="w-full" onClick={() => setVerEnc(!verEnc)}>{verEnc ? t("topico.ocultarEnc") : t("topico.mostrarEnc")}</Button>}
      </div>
      {open && <CompromissoForm open={open} onOpenChange={setOpen} topicoId={sem ? null : id} onSaved={(cid) => { refresh(); nav({ to: "/compromissos/$id", params: { id: cid } }); }} />}
    </>
  );
}

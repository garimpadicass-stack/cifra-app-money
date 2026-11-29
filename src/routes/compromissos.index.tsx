import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/cifra/AppShell";
import { CompromissoForm } from "@/components/cifra/CompromissoForm";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useCompromissos, useParcelas, useRefresh } from "@/lib/queries";
import { formatBRL, formatDate, resumoCompromisso, situacaoEfetiva } from "@/lib/finance";

export const Route = createFileRoute("/compromissos/")({
  head: () => ({ meta: [{ title: "Compromissos · Cifra App" }, { name: "description", content: "Suas dívidas e parcelas em um só lugar." }, { property: "og:title", content: "Compromissos · Cifra App" }, { property: "og:description", content: "Suas dívidas e parcelas." }] }),
  component: Lista,
});

function Lista() {
  const { data: comps = [], isLoading } = useCompromissos(); const { data: parcelas = [] } = useParcelas();
  const [open, setOpen] = useState(false); const refresh = useRefresh(); const nav = useNavigate();
  const [verEnc, setVerEnc] = useState(false);
  const lista = comps.filter((c) => verEnc || !c.encerrado);
  return (
    <>
      <PageHeader title="Compromissos" subtitle={`${comps.filter((c) => !c.encerrado).length} ativos`} action={
        <Button onClick={() => setOpen(true)} className="rounded-full bg-mint text-mint-foreground hover:bg-mint/90"><Plus />Novo</Button>} />
      <div className="-mt-5 space-y-3 px-4">
        {isLoading && <p className="card-soft p-6 text-center text-sm text-muted-foreground">Carregando…</p>}
        {!isLoading && !lista.length && <p className="card-soft p-6 text-center text-sm text-muted-foreground">Nenhum compromisso ainda. Toque em “Novo”.</p>}
        {lista.map((c) => {
          const ps = parcelas.filter((p) => p.compromisso_id === c.id); const r = resumoCompromisso(ps);
          const atras = ps.filter((p) => situacaoEfetiva(p) === "atrasada").length;
          return (
            <Link key={c.id} to="/compromissos/$id" params={{ id: c.id }} className="card-soft block p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><p className="truncate font-semibold">{c.nome}{c.encerrado && <span className="ml-2 text-xs font-normal text-muted-foreground">(encerrado)</span>}</p>
                  <p className="truncate text-sm text-muted-foreground">{c.destinatario || "—"}</p></div>
                <div className="text-right"><p className="font-semibold tabular-nums text-expense">− {formatBRL(c.valor_parcela)}</p><p className="text-xs text-muted-foreground">por parcela</p></div>
              </div>
              <Progress value={r.pct * 100} className="mt-3 h-2" aria-label="Progresso" />
              <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                <span>{r.pagas} pagas · {r.faltam} faltam{atras ? <span className="font-semibold text-warning"> · ⚠ {atras} atrasada{atras > 1 ? "s" : ""}</span> : null}</span>
                <span>{formatDate(c.data_inicio)} → {formatDate(c.data_termino)}</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-xl bg-muted p-2"><p className="text-xs text-muted-foreground">Já pago</p><p className="font-semibold tabular-nums">{formatBRL(r.totalPago)}</p></div>
                <div className="rounded-xl bg-muted p-2"><p className="text-xs text-muted-foreground">Falta pagar</p><p className="font-semibold tabular-nums">{formatBRL(r.totalFalta)}</p></div>
              </div>
            </Link>
          );
        })}
        {comps.some((c) => c.encerrado) && <Button variant="ghost" className="w-full" onClick={() => setVerEnc(!verEnc)}>{verEnc ? "Ocultar encerrados" : "Mostrar encerrados"}</Button>}
      </div>
      {open && <CompromissoForm open={open} onOpenChange={setOpen} onSaved={(id) => { refresh(); nav({ to: "/compromissos/$id", params: { id } }); }} />}
    </>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/cifra/AppShell";
import { MovList } from "@/components/cifra/Items";
import { Button } from "@/components/ui/button";
import { useCompromissos, useEntradas, useParcelas } from "@/lib/queries";
import { movimentosDoDia } from "@/lib/movimentos";
import { formatLongDate, fromISO, toISO, todayISO } from "@/lib/finance";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/calendario")({
  head: () => ({ meta: [{ title: "Calendário · Cifra App" }, { name: "description", content: "Vencimentos e recebimentos do mês." }, { property: "og:title", content: "Calendário · Cifra App" }, { property: "og:description", content: "Vencimentos e recebimentos do mês." }] }),
  component: Calendario,
});

function Calendario() {
  const { data: parcelas = [] } = useParcelas(); const { data: comps = [] } = useCompromissos(); const { data: entradas = [] } = useEntradas();
  const hoje = todayISO();
  const [mes, setMes] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [sel, setSel] = useState(hoje);
  const dias = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const offset = mes.getDay();
  const cells = Array.from({ length: dias }, (_, i) => toISO(new Date(mes.getFullYear(), mes.getMonth(), i + 1)));
  const itensSel = movimentosDoDia(sel, parcelas, comps, entradas);
  const mudar = (n: number) => setMes(new Date(mes.getFullYear(), mes.getMonth() + n, 1));

  return (
    <>
      <PageHeader title="Calendário" subtitle={mes.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })} action={
        <div className="flex gap-1">
          <Button size="icon" variant="ghost" className="text-brand-foreground hover:bg-brand-foreground/10 hover:text-brand-foreground" onClick={() => mudar(-1)} aria-label="Mês anterior"><ChevronLeft /></Button>
          <Button size="icon" variant="ghost" className="text-brand-foreground hover:bg-brand-foreground/10 hover:text-brand-foreground" onClick={() => mudar(1)} aria-label="Próximo mês"><ChevronRight /></Button>
        </div>} />
      <div className="-mt-5 space-y-4 px-4">
        <section className="card-soft p-3">
          <div className="grid grid-cols-7 text-center text-xs font-medium text-muted-foreground">{["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => <span key={i} className="py-2">{d}</span>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: offset }).map((_, i) => <span key={"x" + i} />)}
            {cells.map((iso) => {
              const m = movimentosDoDia(iso, parcelas, comps, entradas);
              const temIn = m.some((x) => x.tipo === "in"), temOut = m.some((x) => x.tipo === "out");
              return (
                <button key={iso} onClick={() => setSel(iso)} className={cn("flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition",
                  sel === iso ? "bg-primary text-primary-foreground" : iso === hoje ? "bg-accent text-accent-foreground font-bold" : "hover:bg-muted")}
                  aria-label={`${fromISO(iso).getDate()}${temOut ? ", tem saída" : ""}${temIn ? ", tem entrada" : ""}`}>
                  {fromISO(iso).getDate()}
                  <span className="mt-0.5 flex h-1.5 gap-0.5">
                    {temOut && <span className={cn("size-1.5 rounded-full", sel === iso ? "bg-primary-foreground" : "bg-expense")} />}
                    {temIn && <span className={cn("size-1.5 rounded-sm", sel === iso ? "bg-primary-foreground" : "bg-income")} />}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex justify-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-expense" />− Saída</span>
            <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-income" />+ Entrada</span>
          </div>
        </section>
        <section className="card-soft px-4 pt-4 pb-1">
          <h2 className="font-semibold capitalize">{formatLongDate(fromISO(sel))}</h2>
          <MovList items={itensSel} empty="Nada neste dia." />
        </section>
      </div>
    </>
  );
}

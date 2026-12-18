import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { MovList, type Mov } from "@/components/cifra/Items";
import { F } from "@/components/cifra/CompromissoForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/lib/supabase";
import { useAvulsos, useCompromissos, useEntradas, useGastos, useParcelas, useRefresh } from "@/lib/queries";
import { movimentosDoDia } from "@/lib/movimentos";
import { addDaysISO, entradaNoDia, formatBRL, formatLongDate, fromISO, todayISO } from "@/lib/finance";
import { getLocale } from "@/lib/locale";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/calendario")({
  head: () => ({ meta: [{ title: "Calendário · Cifra App" }, { name: "description", content: "Planilha contínua com entradas, compromissos e avulsos de cada dia." }, { property: "og:title", content: "Calendário · Cifra App" }, { property: "og:description", content: "Planilha contínua dos seus meses." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Calendario,
});

type Modo = "entradas" | "comp" | "avulsos" | "todos";
const ANTES = 6, DEPOIS = 12;
const compact = (v: number) => new Intl.NumberFormat(getLocale(), { notation: "compact", maximumFractionDigits: v < 1000 ? 0 : 1 }).format(v);
const iso = (a: number, m: number, d: number) => `${a}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

function Calendario() {
  const { data: parcelas = [] } = useParcelas(); const { data: comps = [] } = useCompromissos(); const { data: entradas = [] } = useEntradas();
  const { data: avulsos = [] } = useAvulsos(); const { data: gastos = [] } = useGastos();
  const [modo, setModo] = useState<Modo>("todos"); const [vis, setVis] = useState(ANTES); const [sel, setSel] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const hoje = todayISO(); const base = new Date();
  const meses = Array.from({ length: ANTES + DEPOIS + 1 }, (_, i) => { const d = new Date(base.getFullYear(), base.getMonth() - ANTES + i, 1); return { a: d.getFullYear(), m: d.getMonth(), dias: new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), d }; });
  const ativos = new Set(comps.filter((c) => !c.encerrado).map((c) => c.id));

  const dia = (d: string) => {
    const ps = parcelas.filter((p) => p.vencimento === d && ativos.has(p.compromisso_id));
    const comp = ps.reduce((s, p) => s + Number(p.valor), 0);
    const ent = entradas.filter((e) => entradaNoDia(e, d)).reduce((s, e) => s + Number(e.valor), 0);
    const av = avulsos.filter((a) => a.data === d).reduce((s, a) => s + Number(a.valor), 0);
    const gs = gastos.filter((g) => g.data === d).reduce((s, g) => s + Number(g.valor), 0);
    const atraso = ps.some((p) => p.situacao !== "paga" && d < hoje);
    const breve = d >= hoje && d <= addDaysISO(hoje, 3);
    return { ent, comp, av, sai: comp + av + gs, atraso, breve };
  };

  const [largura, setLargura] = useState(0); const posicionado = useRef(false);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const medir = () => setLargura(el.clientWidth - 24);
    medir(); const ro = new ResizeObserver(medir); ro.observe(el); return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    const el = ref.current; if (!el || !largura || posicionado.current) return;
    posicionado.current = true; el.scrollLeft = largura * ANTES;
  }, [largura]);
  useEffect(() => {
    const el = ref.current; if (!el || !largura) return;
    const on = () => setVis(Math.round(el.scrollLeft / largura));
    el.addEventListener("scroll", on, { passive: true }); return () => el.removeEventListener("scroll", on);
  }, [largura]);

  const mv = meses[Math.min(Math.max(vis, 0), meses.length - 1)]!;
  let totE = 0, totS = 0;
  for (let i = 1; i <= mv.dias; i++) { const x = dia(iso(mv.a, mv.m, i)); totE += x.ent; totS += x.sai; }
  const perf = totE - totS;
  const faixas: { k: "ent" | "sai" | "av" | "comp"; l: string }[] = modo === "todos"
    ? [{ k: "ent", l: t("c.entradas") }, { k: "sai", l: t("c.saidas") }, { k: "av", l: t("c.avulsos") }, { k: "comp", l: t("c.comp") }]
    : [{ k: modo === "entradas" ? "ent" : modo === "comp" ? "comp" : "av", l: "" }];
  const rowH = "h-5";

  return (
    <div className="flex h-[calc(100dvh-7rem)] flex-col">
      <header className="bg-brand px-4 pt-safe pb-3 text-brand-foreground">
        <div className="flex items-center justify-between pt-4">
          <h1 className="text-xl font-bold">{t("cal.title")}</h1>
          <span className="text-sm capitalize opacity-80">{mv.d.toLocaleDateString(getLocale(), { month: "long", year: "numeric" })}</span>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1 rounded-xl bg-brand-foreground/10 p-1">
          {(["entradas", "comp", "avulsos", "todos"] as Modo[]).map((m) => (
            <button key={m} onClick={() => setModo(m)} className={cn("rounded-lg py-1.5 text-xs font-medium transition", modo === m ? "bg-mint text-mint-foreground" : "opacity-80")}>{t(`c.${m}` as "c.todos")}</button>
          ))}
        </div>
      </header>
      <div ref={ref} className="min-h-0 flex-1 snap-x snap-mandatory overflow-auto overscroll-contain scroll-pl-6 text-[9px] [scrollbar-width:none]">
        <div className="flex w-max min-w-full">
          <div className="sticky left-0 z-20 w-6 shrink-0 border-r bg-card text-center text-muted-foreground">
            <div className={cn("sticky top-0 z-30 border-b bg-muted", modo === "todos" ? "h-10" : rowH)} />
            {Array.from({ length: 31 }, (_, i) => <div key={i} className={cn(rowH, "flex items-center justify-center border-b")}>{i + 1}</div>)}
          </div>
          {meses.map((M) => (
            <div key={`${M.a}-${M.m}`} className="flex shrink-0 snap-start flex-col border-r-2 border-primary/30" style={{ width: largura || "calc(100vw - 1.5rem)" }}>
              <div className="sticky top-0 z-10 border-b bg-muted font-semibold">
                <div className={cn(rowH, "flex items-center justify-center capitalize")}>{M.d.toLocaleDateString(getLocale(), { month: "long", year: "numeric" })}</div>
                {modo === "todos" && <div className={cn(rowH, "grid")} style={{ gridTemplateColumns: `repeat(${faixas.length}, 1fr)` }}>
                  {faixas.map((f) => <span key={f.k} className="flex items-center justify-center truncate px-0.5">{f.l}</span>)}</div>}
              </div>
              {Array.from({ length: 31 }, (_, i) => {
                if (i >= M.dias) return <div key={i} className={cn(rowH, "border-b bg-muted/40")} />;
                const d = iso(M.a, M.m, i + 1); const x = dia(d);
                return (
                  <button key={i} onClick={() => setSel(d)} className={cn(rowH, "grid border-b text-right tabular-nums", d === hoje && "bg-accent/60")} style={{ gridTemplateColumns: `repeat(${faixas.length}, 1fr)` }}>
                    {faixas.map((f) => {
                      const v = x[f.k];
                      const cor = f.k === "ent" ? "text-income" : f.k === "comp" ? (x.atraso ? "text-destructive" : x.breve ? "text-warning" : "text-orange-600 dark:text-orange-400") : "text-expense";
                      return <span key={f.k} className={cn("truncate border-l px-0.5 font-semibold leading-5", cor)}>{v > 0 ? `${f.k === "ent" ? "+" : "−"}${f.k === "comp" && x.atraso ? "!" : ""}${compact(v)}` : ""}</span>;
                    })}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <footer className="border-t bg-card px-4 py-2 text-xs">
        <div className="flex justify-between"><span>{t("c.totEnt")}</span><span className="font-semibold text-income tabular-nums">+ {formatBRL(totE)}</span></div>
        <div className="flex justify-between"><span>{t("c.totSai")}</span><span className="font-semibold text-expense tabular-nums">− {formatBRL(totS)}</span></div>
        <div className={cn("mt-1 flex justify-between rounded-lg px-2 py-1 text-sm font-bold", perf >= 0 ? "bg-income/10 text-income" : "bg-destructive/10 text-destructive")}>
          <span>{t("c.perf")}</span><span className="tabular-nums">{perf >= 0 ? "+" : "−"} {formatBRL(Math.abs(perf))}</span></div>
      </footer>
      {sel && <DiaDialog d={sel} onClose={() => setSel(null)} movs={[...movimentosDoDia(sel, parcelas, comps, entradas),
        ...avulsos.filter((a) => a.data === sel).map((a): Mov => ({ key: "a" + a.id, tipo: "out", titulo: a.descricao, sub: t("c.avulsos"), valor: Number(a.valor), data: sel }))]} />}
    </div>
  );
}

function DiaDialog({ d, onClose, movs }: { d: string; onClose: () => void; movs: Mov[] }) {
  const refresh = useRefresh();
  const [desc, setDesc] = useState(""); const [valor, setValor] = useState(""); const [rec, setRec] = useState(false); const [busy, setBusy] = useState(false);
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); const v = Number(valor.replace(",", "."));
    if (!(v > 0)) return void toast.error(t("common.valorInvalido"));
    setBusy(true);
    const { error } = await supabase.from("entradas").insert({ descricao: desc, valor: v, data_recebimento: d, recorrente: rec });
    setBusy(false);
    if (error) return void toast.error(error.message);
    toast.success(t("common.salvo")); setDesc(""); setValor(""); setRec(false); refresh();
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="capitalize">{formatLongDate(fromISO(d))}</DialogTitle></DialogHeader>
        <MovList items={movs} empty={t("cal.nada")} />
        <form onSubmit={salvar} className="space-y-3 border-t pt-3">
          <p className="text-sm font-semibold text-income">+ {t("cal.novoProvento")}</p>
          <F l={t("common.descricao")} id="cd"><Input id="cd" required value={desc} onChange={(e) => setDesc(e.target.value)} /></F>
          <F l={t("common.valor")} id="cv"><Input id="cv" inputMode="decimal" required value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" /></F>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rec} onChange={(e) => setRec(e.target.checked)} />{t("mov.todoMes")}</label>
          <Button type="submit" disabled={busy} className="w-full">{busy ? t("common.salvando") : t("common.salvar")}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

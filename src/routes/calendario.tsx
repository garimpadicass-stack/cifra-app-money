import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Filter } from "lucide-react";
import { PageHeader } from "@/components/cifra/AppShell";
import { MovList, type Mov } from "@/components/cifra/Items";
import { F } from "@/components/cifra/CompromissoForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/lib/supabase";
import { useAvulsos, useCategorias, useCompromissos, useEntradas, useGastos, useParcelas, useRefresh } from "@/lib/queries";
import { movimentosDoDia } from "@/lib/movimentos";
import { useMetaDiaria, nomeCategoria } from "@/lib/meta";
import { entradasDoMes, fixosDoMes, performanceMes, rendaMedia, simularCompra } from "@/lib/rules";
import { addDaysISO, formatBRL, formatDate, formatLongDate, fromISO, toISO, todayISO } from "@/lib/finance";
import { getLocale } from "@/lib/locale";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/calendario")({
  head: () => ({ meta: [{ title: "Calendário e Projeções · Cifra App" }, { name: "description", content: "Calendário do mês, simulador de compras, performance e resumo mensal." }, { property: "og:title", content: "Calendário e Projeções · Cifra App" }, { property: "og:description", content: "Calendário do mês, simulador e resumo mensal." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Calendario,
});

type Filtro = "tudo" | "proventos" | "descontos" | "diario";
const compact = (v: number) => new Intl.NumberFormat(getLocale(), { notation: "compact", maximumFractionDigits: 1 }).format(v);

function useDados() {
  const { data: parcelas = [] } = useParcelas(); const { data: comps = [] } = useCompromissos(); const { data: entradas = [] } = useEntradas();
  const { data: avulsos = [] } = useAvulsos(); const { data: gastos = [] } = useGastos(); const { data: cats = [] } = useCategorias();
  return { parcelas, comps, entradas, avulsos, gastos, cats };
}

function Calendario() {
  const [view, setView] = useState<"cal" | "proj">("cal");
  const [mes, setMes] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const mudar = (n: number) => setMes(new Date(mes.getFullYear(), mes.getMonth() + n, 1));
  return (
    <>
      <PageHeader title={t("cal.title")} subtitle={mes.toLocaleDateString(getLocale(), { month: "long", year: "numeric" })} action={
        <div className="flex gap-1">
          <Button size="icon" variant="ghost" className="text-brand-foreground hover:bg-brand-foreground/10 hover:text-brand-foreground" onClick={() => mudar(-1)} aria-label={t("cal.mesAnt")}><ChevronLeft /></Button>
          <Button size="icon" variant="ghost" className="text-brand-foreground hover:bg-brand-foreground/10 hover:text-brand-foreground" onClick={() => mudar(1)} aria-label={t("cal.mesProx")}><ChevronRight /></Button>
        </div>} />
      <div className="-mt-5 space-y-3 px-4">
        <div className="card-soft grid grid-cols-2 gap-1 p-1">
          {(["cal", "proj"] as const).map((v) => (
            <button key={v} onClick={() => setView(v)} className={cn("rounded-lg py-2 text-sm font-medium transition", view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>{t(v === "cal" ? "cal.viewCal" : "cal.viewProj")}</button>
          ))}
        </div>
        {view === "cal" ? <VisaoCal mes={mes} mudar={mudar} /> : <Projecoes mes={mes} />}
      </div>
    </>
  );
}

function VisaoCal({ mes, mudar }: { mes: Date; mudar: (n: number) => void }) {
  const d = useDados(); const { meta } = useMetaDiaria();
  const hoje = todayISO();
  const [filtro, setFiltro] = useState<Filtro>("tudo"); const [openF, setOpenF] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const touch = useRef<number | null>(null);
  const dias = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: dias }, (_, i) => toISO(new Date(mes.getFullYear(), mes.getMonth(), i + 1)));

  const movs = (iso: string): Mov[] => {
    const base = movimentosDoDia(iso, d.parcelas, d.comps, d.entradas);
    d.avulsos.filter((a) => a.data === iso).forEach((a) => base.push({ key: "a" + a.id, tipo: "out", titulo: a.descricao, sub: t("avulso.title"), valor: Number(a.valor), data: iso }));
    return base;
  };
  const gastosDia = (iso: string) => d.gastos.filter((g) => g.data === iso);
  const outs = cells.map((iso) => movs(iso).filter((m) => m.tipo === "out").reduce((s, m) => s + m.valor, 0));
  const maxOut = Math.max(0, ...outs);

  return (
    <>
      <section className="card-soft p-2" onTouchStart={(e) => { touch.current = e.touches[0]?.clientX ?? null; }}
        onTouchEnd={(e) => { const x = e.changedTouches[0]?.clientX; if (touch.current != null && x != null && Math.abs(x - touch.current) > 50) mudar(x < touch.current ? 1 : -1); touch.current = null; }}>
        <div className="mb-1 flex items-center justify-between px-1">
          <span className="text-xs text-muted-foreground">{t("cal.arraste")}</span>
          <div className="relative">
            <Button size="sm" variant="outline" className="h-8 gap-1" onClick={() => setOpenF(!openF)}><Filter className="size-3.5" />{t(`cal.${filtro}` as "cal.tudo")}</Button>
            {openF && <div className="absolute right-0 z-20 mt-1 w-36 rounded-xl border bg-popover p-1 shadow-lg">
              {(["tudo", "proventos", "descontos", "diario"] as Filtro[]).map((f) => (
                <button key={f} onClick={() => { setFiltro(f); setOpenF(false); }} className={cn("block w-full rounded-lg px-3 py-2 text-left text-sm", filtro === f ? "bg-accent text-accent-foreground" : "hover:bg-muted")}>{t(`cal.${f}` as "cal.tudo")}</button>
              ))}
            </div>}
          </div>
        </div>
        <div className="grid grid-cols-7 text-center text-[10px] font-medium uppercase text-muted-foreground">
          {Array.from({ length: 7 }, (_, i) => <span key={i} className="py-1">{new Date(2024, 0, 7 + i).toLocaleDateString(getLocale(), { weekday: "narrow" })}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-0.5">
          {Array.from({ length: mes.getDay() }).map((_, i) => <span key={"x" + i} />)}
          {cells.map((iso, i) => {
            const m = movs(iso); const g = gastosDia(iso).reduce((s, x) => s + Number(x.valor), 0);
            const tin = m.filter((x) => x.tipo === "in").reduce((s, x) => s + x.valor, 0);
            const tout = outs[i] ?? 0;
            const atraso = m.some((x) => x.situacao === "atrasada");
            const breve = iso >= hoje && iso <= addDaysISO(hoje, 3);
            const outCor = atraso || (tout > 0 && tout === maxOut && tout > 0) ? "text-destructive" : breve ? "text-warning" : "text-orange-600 dark:text-orange-400";
            const showIn = filtro === "tudo" || filtro === "proventos", showOut = filtro === "tudo" || filtro === "descontos", showG = filtro === "diario";
            return (
              <button key={iso} onClick={() => setSel(iso)} className={cn("flex h-[3.6rem] flex-col items-center rounded-lg border border-transparent pt-0.5 text-[9px] leading-tight transition",
                iso === hoje ? "border-primary bg-accent/40" : "hover:bg-muted")}>
                <span className={cn("text-xs", iso === hoje && "font-bold")}>{fromISO(iso).getDate()}</span>
                {showIn && tin > 0 && <span className="font-semibold text-income">+{compact(tin)}</span>}
                {showOut && tout > 0 && <span className={cn("font-semibold", outCor)}>{atraso ? "!" : ""}−{compact(tout)}</span>}
                {showG && g > 0 && <span className={cn("font-semibold", meta != null && g > meta ? "text-destructive" : "text-expense")}>−{compact(g)}</span>}
                {meta != null && <span className="mt-auto pb-0.5 text-muted-foreground">{compact(meta)}</span>}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
          <span className="text-income">+ {t("cal.legIn")}</span><span className="text-warning">− {t("cal.legBreve")}</span>
          <span className="text-orange-600 dark:text-orange-400">− {t("cal.legPrev")}</span><span className="text-destructive">! {t("cal.legAtraso")}</span>
          {meta != null && <span>{t("cal.metaDia", { v: formatBRL(meta) })}</span>}
        </div>
      </section>
      {filtro !== "tudo" && <ListaFiltro filtro={filtro} cells={cells} movs={movs} dados={d} onNovo={() => setSel(todayISO())} />}
      <DiaDialog iso={sel} onClose={() => setSel(null)} movs={sel ? movs(sel) : []} gastos={sel ? gastosDia(sel) : []} cats={d.cats} meta={meta} />
    </>
  );
}

function ListaFiltro({ filtro, cells, movs, dados, onNovo }: { filtro: Filtro; cells: string[]; movs: (iso: string) => Mov[]; dados: ReturnType<typeof useDados>; onNovo: () => void }) {
  let items: Mov[] = [];
  if (filtro === "diario") items = dados.gastos.filter((g) => cells.includes(g.data)).map((g) => ({ key: g.id, tipo: "out" as const, titulo: g.descricao || nomeCategoria(dados.cats.find((c) => c.id === g.categoria_id)), valor: Number(g.valor), data: g.data }));
  else items = cells.flatMap((iso) => movs(iso).filter((m) => m.tipo === (filtro === "proventos" ? "in" : "out")));
  return (
    <section className="card-soft px-4 pt-3 pb-1">
      <div className="flex items-center justify-between"><h2 className="font-semibold">{t(`cal.${filtro}` as "cal.tudo")}</h2>
        {filtro !== "diario" && <Button size="sm" onClick={onNovo}>{t(filtro === "proventos" ? "cal.novoProvento" : "cal.novoDesconto")}</Button>}</div>
      <MovList items={items} empty={t("cal.nadaFiltro")} showDate />
    </section>
  );
}

function DiaDialog({ iso, onClose, movs, gastos, cats, meta }: { iso: string | null; onClose: () => void; movs: Mov[]; gastos: { id: string; valor: number; categoria_id: string | null; descricao: string | null }[]; cats: ReturnType<typeof useDados>["cats"]; meta: number | null }) {
  const refresh = useRefresh();
  const [tipo, setTipo] = useState<"in" | "out">("in"); const [desc, setDesc] = useState(""); const [valor, setValor] = useState(""); const [rec, setRec] = useState(false); const [busy, setBusy] = useState(false);
  if (!iso) return null;
  const all: Mov[] = [...movs, ...gastos.map((g) => ({ key: "g" + g.id, tipo: "out" as const, titulo: g.descricao || nomeCategoria(cats.find((c) => c.id === g.categoria_id)), sub: t("cal.diario"), valor: Number(g.valor), data: iso }))];
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); const v = Number(valor.replace(",", "."));
    if (!(v > 0)) return void toast.error(t("common.valorInvalido"));
    setBusy(true);
    const { error } = tipo === "in"
      ? await supabase.from("entradas").insert({ descricao: desc, valor: v, data_recebimento: iso, recorrente: rec })
      : await supabase.from("avulsos").insert({ descricao: desc, valor: v, data: iso });
    setBusy(false);
    if (error) return void toast.error(error.message);
    toast.success(t("common.salvo")); setDesc(""); setValor(""); setRec(false); refresh();
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="capitalize">{formatLongDate(fromISO(iso))}</DialogTitle></DialogHeader>
        {meta != null && <p className="text-xs text-muted-foreground">{t("cal.metaDia", { v: formatBRL(meta) })}</p>}
        <MovList items={all} empty={t("cal.nada")} />
        <form onSubmit={salvar} className="space-y-3 border-t pt-3">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
            <button type="button" onClick={() => setTipo("in")} className={cn("rounded-lg py-1.5 text-sm", tipo === "in" && "bg-card font-semibold text-income shadow")}>+ {t("cal.novoProvento")}</button>
            <button type="button" onClick={() => setTipo("out")} className={cn("rounded-lg py-1.5 text-sm", tipo === "out" && "bg-card font-semibold text-expense shadow")}>− {t("cal.novoDesconto")}</button>
          </div>
          <F l={t("common.descricao")} id="cd"><Input id="cd" required value={desc} onChange={(e) => setDesc(e.target.value)} /></F>
          <F l={t("common.valor")} id="cv"><Input id="cv" inputMode="decimal" required value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" /></F>
          {tipo === "in" && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rec} onChange={(e) => setRec(e.target.checked)} />{t("mov.todoMes")}</label>}
          <Button type="submit" disabled={busy} className="w-full">{busy ? t("common.salvando") : t("common.salvar")}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Projecoes({ mes }: { mes: Date }) {
  const d = useDados();
  const ano = mes.getFullYear(), m = mes.getMonth();
  const renda = rendaMedia(d.entradas, ano, m);
  const [f, setF] = useState({ valor: "", primeira: todayISO(), n: "" });
  const [sim, setSim] = useState<ReturnType<typeof simularCompra> | null>(null);
  const [resumo, setResumo] = useState(false);
  const perf = performanceMes(ano, m, d.entradas, d.parcelas, d.avulsos, d.gastos);
  const proximos = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const dt = new Date(ano, m + i, 1); const a = dt.getFullYear(), mm = dt.getMonth();
    const r = entradasDoMes(d.entradas, a, mm); const s = fixosDoMes(d.parcelas, d.comps, a, mm);
    const c = sim?.meses.find((x) => x.ano === a && x.mes === mm)?.valor ?? 0;
    return { dt, r, s, c, sobra: r - s - c };
  }), [ano, m, d.entradas, d.parcelas, d.comps, sim]);

  const mk = `${ano}-${String(m + 1).padStart(2, "0")}`;
  const provs = d.entradas.filter((e) => e.recorrente ? e.data_recebimento.slice(0, 7) <= mk : e.data_recebimento.startsWith(mk));
  const pagas = d.parcelas.filter((p) => p.situacao === "paga" && (p.data_pagamento ?? p.vencimento).startsWith(mk));
  const porCat = new Map<string, number>();
  d.gastos.filter((g) => g.data.startsWith(mk)).forEach((g) => { const k = nomeCategoria(d.cats.find((c) => c.id === g.categoria_id)); porCat.set(k, (porCat.get(k) ?? 0) + Number(g.valor)); });
  const avs = d.avulsos.filter((a) => a.data.startsWith(mk));

  return (
    <>
      <section className="card-soft space-y-3 p-4">
        <div><h2 className="font-semibold">{t("proj.simulador")}</h2><p className="text-xs text-muted-foreground">{t("proj.simDesc")}</p></div>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const v = Number(f.valor.replace(",", ".")), n = parseInt(f.n); if (!(v > 0) || !(n > 0)) return void toast.error(t("common.valorInvalido")); setSim(simularCompra(v, f.primeira, n, renda)); }}>
          <F l={t("proj.valorTotal")} id="sv"><Input id="sv" inputMode="decimal" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} placeholder="0,00" /></F>
          <div className="grid grid-cols-2 gap-3">
            <F l={t("proj.primeira")} id="sp"><Input id="sp" type="date" value={f.primeira} onChange={(e) => setF({ ...f, primeira: e.target.value })} /></F>
            <F l={t("proj.nParcelas")} id="sn"><Input id="sn" inputMode="numeric" value={f.n} onChange={(e) => setF({ ...f, n: e.target.value })} /></F>
          </div>
          <div className="flex gap-2"><Button type="submit" className="flex-1">{t("proj.simular")}</Button>{sim && <Button type="button" variant="outline" onClick={() => setSim(null)}>{t("proj.limpar")}</Button>}</div>
        </form>
        {sim && <p className="rounded-xl bg-muted p-3 text-sm">{sim.pctRenda == null ? t("proj.semRenda") : t("proj.compromete", { v: formatBRL(sim.parcela), p: new Intl.NumberFormat(getLocale(), { style: "percent", maximumFractionDigits: 1 }).format(sim.pctRenda) })}</p>}
        <div>
          <h3 className="mb-1 text-sm font-medium">{t("proj.meses")}</h3>
          <div className="divide-y text-sm">
            {proximos.map((p) => (
              <div key={p.dt.toISOString()} className="flex items-center justify-between py-2">
                <div><p className="capitalize">{p.dt.toLocaleDateString(getLocale(), { month: "long", year: "numeric" })}</p>
                  <p className="text-xs text-muted-foreground">{t("proj.renda")} +{formatBRL(p.r)} · {t("proj.saidas")} −{formatBRL(p.s)}{p.c ? ` · ${t("proj.compra")} −${formatBRL(p.c)}` : ""}</p></div>
                <span className={cn("text-right text-xs font-semibold", p.sobra >= 0 ? "text-income" : "text-destructive")}>{p.sobra >= 0 ? "+ " + t("proj.sobra", { v: formatBRL(p.sobra) }) : "− " + t("proj.falta", { v: formatBRL(-p.sobra) })}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="card-soft space-y-2 p-4">
        <h2 className="font-semibold">{t("proj.performance")}</h2><p className="text-xs text-muted-foreground">{t("proj.perfDesc")}</p>
        <div className="flex justify-between text-sm"><span>{t("proj.entrou")}</span><span className="text-income">+ {formatBRL(perf.entrou)}</span></div>
        <div className="flex justify-between text-sm"><span>{t("proj.saiu")}</span><span className="text-expense">− {formatBRL(perf.saiu)}</span></div>
        <div className={cn("flex justify-between rounded-xl p-3 font-semibold", perf.resultado >= 0 ? "bg-income/10 text-income" : "bg-destructive/10 text-destructive")}>
          <span>{perf.resultado >= 0 ? t("proj.positiva") : t("proj.negativa")}</span><span>{perf.resultado >= 0 ? "+" : "−"} {formatBRL(Math.abs(perf.resultado))}</span></div>
        <Button variant="outline" className="w-full" onClick={() => setResumo(true)}>{t("proj.resumo")}</Button>
      </section>
      <Dialog open={resumo} onOpenChange={setResumo}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{t("proj.resumo")} · <span className="capitalize">{mes.toLocaleDateString(getLocale(), { month: "long", year: "numeric" })}</span></DialogTitle></DialogHeader>
          <Bloco titulo={t("proj.resumoProv")} rows={provs.map((e) => [e.descricao, Number(e.valor), "in"])} />
          <Bloco titulo={t("proj.resumoComp")} rows={pagas.map((p) => [`${d.comps.find((c) => c.id === p.compromisso_id)?.nome ?? ""} ${p.numero} · ${formatDate(p.data_pagamento)}`, Number(p.valor), "out"])} />
          <Bloco titulo={t("proj.resumoAvulsos")} rows={avs.map((a) => [a.descricao, Number(a.valor), "out"])} />
          <Bloco titulo={t("proj.resumoGastos")} rows={[...porCat].map(([k, v]) => [k, v, "out"])} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function Bloco({ titulo, rows }: { titulo: string; rows: [string, number, "in" | "out"][] }) {
  const tot = rows.reduce((s, r) => s + r[1], 0);
  return (
    <div className="space-y-1">
      <h3 className="flex justify-between text-sm font-semibold"><span>{titulo}</span>{rows.length > 0 && <span>{formatBRL(tot)}</span>}</h3>
      {!rows.length && <p className="text-xs text-muted-foreground">{t("proj.nada")}</p>}
      {rows.map((r, i) => <div key={i} className="flex justify-between text-sm"><span className="truncate">{r[0]}</span><span className={r[2] === "in" ? "text-income" : "text-expense"}>{r[2] === "in" ? "+" : "−"} {formatBRL(r[1])}</span></div>)}
    </div>
  );
}

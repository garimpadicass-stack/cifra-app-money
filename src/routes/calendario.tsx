import { createFileRoute } from "@tanstack/react-router";
import { MoneyInput } from "@/components/cifra/MoneyInput";
import { lerValor, paraValor } from "@/lib/valor";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, CalendarClock, CreditCard, CalendarRange, LayoutGrid, Pencil, Trash2, Check, ChevronDown, ChevronLeft, ChevronRight, DollarSign } from "lucide-react";
import { F } from "@/components/cifra/CompromissoForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAvulsos, useCategorias, useCompromissos, useConfirmacoes, useEntradas, useGastos, useParcelas, usePerfil, useRefresh, useTopicos } from "@/lib/queries";
import { comecoApp, saldoApp, totalMensal, valorDiario } from "@/lib/diario";
import { cartoesDe } from "@/lib/cartao";
import { montarAgenda, type ItemAgenda } from "@/lib/agenda";
import { confirmar, desfazer, editar, excluir, invCategoriaId, registrar } from "@/lib/acoes";
import { Link } from "@tanstack/react-router";
import { addDaysISO, formatBRL, formatDate, formatLongDate, fromISO, todayISO } from "@/lib/finance";
import { getLocale } from "@/lib/locale";
import { t, type Key } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/calendario")({
  head: () => ({ meta: [{ title: "Calendário · Cifra App" }, { name: "description", content: "Planilha contínua com entradas, avulsos, compromissos e investimentos de cada dia." }, { property: "og:title", content: "Calendário · Cifra App" }, { property: "og:description", content: "Planilha contínua dos seus meses." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Calendario,
});

type Tipo = ItemAgenda["tipo"];
type Modo = "todos" | Tipo;
const COLS: { k: Tipo; l: Key }[] = [{ k: "ent", l: "c.entradas" }, { k: "av", l: "c.avulsos" }, { k: "comp", l: "c.comp" }, { k: "cart", l: "c.cartao" }, { k: "inv", l: "c.inv" }];
const NOME_TIPO: Record<Tipo, Key> = { ent: "c.entradas", av: "c.avulsos", comp: "c.comp", inv: "c.inv", cart: "c.cartao" };
const ANTES = 6, DEPOIS = 12;
const compact = (v: number) => new Intl.NumberFormat(getLocale(), { notation: "compact", maximumFractionDigits: v < 1000 ? 0 : 1 }).format(v);
const iso = (a: number, m: number, d: number) => `${a}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const COR: Record<Tipo, string> = { ent: "text-income", av: "text-expense", comp: "text-orange-600 dark:text-orange-400", inv: "text-primary", cart: "text-violet-600 dark:text-violet-400" };
const ICONE = { ent: ArrowUp, av: ArrowDown, comp: CalendarClock, inv: DollarSign, cart: CreditCard } as const;
const BOLA: Record<Tipo, string> = { ent: "bg-income text-white", av: "bg-expense text-white", comp: "bg-orange-500 text-white", inv: "bg-income text-white", cart: "bg-violet-500 text-white" };
/** Round badge that identifies each kind of movement: up arrow (income), down arrow (one-off), clock (bill), $ (investment). */
function TipoIcone({ k, className }: { k: Tipo; className?: string }) {
  const I = ICONE[k];
  return <span aria-hidden className={cn("inline-grid shrink-0 place-items-center rounded-full", BOLA[k], className ?? "size-4")}><I className="size-[70%]" strokeWidth={3} /></span>;
}

function Calendario() {
  const { data: parcelas = [] } = useParcelas(); const { data: comps = [] } = useCompromissos(); const { data: entradas = [] } = useEntradas();
  const { data: avulsos = [] } = useAvulsos(); const { data: gastos = [] } = useGastos(); const { data: confs = [] } = useConfirmacoes();
  const { data: cats = [] } = useCategorias(); const { data: perfil } = usePerfil();
  const desde = comecoApp(perfil?.gastos_mensais); const cartoes = cartoesDe(cats, perfil?.gastos_mensais);
  const benIds = new Set(cats.filter((c) => c.chave === "beneficio").map((c) => c.id));
  const gastosConta = gastos.filter((g) => !g.categoria_id || !benIds.has(g.categoria_id));
  const [modo, setModo] = useState<Modo>("todos"); const [vis, setVis] = useState(0); const [sel, setSel] = useState<{ d: string; tipo: Tipo } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [ano, setAno] = useState<number | null>(null); const pendente = useRef<number | null>(null);
  const hoje = todayISO(); const base = new Date();
  // Months shown start at the month the person started using the app (at most ANTES months back).
  const antes = desde ? Math.min(ANTES, Math.max(0, (base.getFullYear() - Number(desde.slice(0, 4))) * 12 + base.getMonth() - (Number(desde.slice(5, 7)) - 1))) : ANTES;
  const meses = Array.from({ length: antes + DEPOIS + 1 }, (_, i) => { const d = new Date(base.getFullYear(), base.getMonth() - antes + i, 1); return { a: d.getFullYear(), m: d.getMonth(), dias: new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), d }; });
  const de = iso(meses[0]!.a, meses[0]!.m, 1), ult = meses.at(-1)!, ate = iso(ult.a, ult.m, ult.dias);
  const invCat = invCategoriaId(cats);

  const porDia = useMemo(() => {
    const m = new Map<string, ItemAgenda[]>();
    for (const it of montarAgenda({ de, ate, desde, ajustes: perfil?.gastos_mensais, cartoes, parcelas, comps, entradas, avulsos, confs, invCatId: invCat })) m.set(it.data, [...(m.get(it.data) ?? []), it]);
    return m;
  }, [de, ate, desde, perfil, parcelas, comps, entradas, avulsos, confs, invCat]);
  const dia = (d: string) => {
    const its = porDia.get(d) ?? [];
    const soma = (k: Tipo) => its.filter((x) => x.tipo === k).reduce((s, x) => s + x.valor, 0);
    const feito = (k: Tipo) => its.some((x) => x.tipo === k) && its.filter((x) => x.tipo === k).every((x) => x.confirmado);
    return { its, ent: soma("ent"), av: soma("av"), comp: soma("comp"), inv: soma("inv"), cart: soma("cart"), feito,
      atraso: its.some((x) => x.tipo === "comp" && !x.confirmado && d < hoje), breve: d >= hoje && d <= addDaysISO(hoje, 3) };
  };

  const [largura, setLargura] = useState(0); const posicionado = useRef(false);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const medir = () => setLargura(el.clientWidth - 24);
    medir(); const ro = new ResizeObserver(medir); ro.observe(el); return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    const el = ref.current; if (!el || !largura || posicionado.current || perfil === undefined) return;
    posicionado.current = true; el.scrollLeft = largura * antes; setVis(antes);
    // Open on today's row, with a few days above it for context.
    el.scrollTop = Math.max(0, (new Date().getDate() - 4) * 20);
  }, [largura, perfil, antes]);
  useEffect(() => {
    const el = ref.current; if (!el || !largura) return;
    const on = () => setVis(Math.round(el.scrollLeft / largura));
    el.addEventListener("scroll", on, { passive: true }); return () => el.removeEventListener("scroll", on);
  }, [largura]);
  useEffect(() => { if (ano === null && pendente.current !== null && largura) { const i = pendente.current; pendente.current = null; requestAnimationFrame(() => { if (ref.current) ref.current.scrollLeft = largura * i; }); } }, [ano, largura]);
  const irPara = (i: number) => ref.current?.scrollTo({ left: largura * Math.min(Math.max(i, 0), meses.length - 1), behavior: "smooth" });

  const mv = meses[Math.min(Math.max(vis, 0), meses.length - 1)]!;
  let totE = 0, totS = 0, totI = 0;
  for (let i = 1; i <= mv.dias; i++) { const x = dia(iso(mv.a, mv.m, i)); totE += x.ent; totS += x.av + x.comp + x.cart; totI += x.inv; }
  const mesStr = `${mv.a}-${String(mv.m + 1).padStart(2, "0")}`;
  totS += gastosConta.filter((g) => g.data.startsWith(mesStr) && (!desde || g.data >= desde)).reduce((s, g) => s + Number(g.valor), 0);
  const perf = totE - totS;
  // In the current month, what matters is where the balance will land: today's real balance, plus income still to come,
  // minus everything still to pay this month (overdue bills included) and the daily budget for the days left.
  const ehMesAtual = mesStr === hoje.slice(0, 7);
  const fimMes = iso(mv.a, mv.m, mv.dias);
  const pendIn = [...porDia.entries()].filter(([d]) => d >= hoje && d <= fimMes).flatMap(([, its]) => its).filter((x) => x.tipo === "ent" && !x.confirmado).reduce((s2, x) => s2 + x.valor, 0);
  const pendOut = [...porDia.entries()].filter(([d]) => d.startsWith(mesStr)).flatMap(([, its]) => its).filter((x) => x.tipo !== "ent" && !x.confirmado).reduce((s2, x) => s2 + x.valor, 0)
    + parcelas.filter((p) => p.situacao !== "paga" && p.vencimento < (desde ?? de) && comps.some((c) => c.id === p.compromisso_id && !c.encerrado)).reduce((s2, p) => s2 + Number(p.valor), 0);
  let diarioRestante = 0; for (let d = addDaysISO(hoje, 1); d <= fimMes; d = addDaysISO(d, 1)) diarioRestante += valorDiario(perfil?.gastos_mensais, d);
  const saldoHoje = saldoApp(confs, perfil?.gastos_mensais, hoje);
  const fimPrevisto = Math.round((saldoHoje + pendIn - pendOut - (totalMensal(perfil?.gastos_mensais) > 0 ? diarioRestante : 0)) * 100) / 100;
  const mostra = ehMesAtual ? fimPrevisto : perf;
  const faixas = modo === "todos" ? COLS : COLS.filter((c) => c.k === modo);
  const rowH = "h-5";

  return (
    <div className="flex h-[calc(100dvh-7rem)] flex-col">
      <header className="bg-brand px-4 pt-safe pb-2.5 text-brand-foreground">
        <div className="flex items-center gap-2 pt-3">
          <h1 className="text-lg font-bold">{t("cal.title")}</h1>
          <button type="button" onClick={() => setAno(ano === null ? mv.a : null)} aria-pressed={ano !== null}
            className={cn("ml-auto flex shrink-0 items-center gap-1 rounded-full border border-brand-foreground/20 px-2.5 py-1 text-[11px] font-medium", ano !== null && "bg-brand-foreground text-brand")}>
            <CalendarRange className="size-3.5" />{t("cal.verAno")}</button>
          <DropdownMenu>
            <DropdownMenuTrigger className=" flex shrink-0 items-center gap-1 rounded-full border border-brand-foreground/20 px-2.5 py-1 text-[11px] font-medium">
              <span className="opacity-70">{t("cal.filtroRot")}:</span>{modo === "todos" ? t("c.todos") : t(NOME_TIPO[modo])}<ChevronDown className="size-3 opacity-70" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-40">
              <DropdownMenuRadioGroup value={modo} onValueChange={(v) => setModo(v as Modo)}>
                <DropdownMenuRadioItem value="todos" className="gap-2"><span aria-hidden className="inline-grid size-4 place-items-center rounded-full bg-muted-foreground text-white"><LayoutGrid className="size-[70%]" strokeWidth={3} /></span>{t("c.todos")}</DropdownMenuRadioItem>
                {COLS.map((c) => <DropdownMenuRadioItem key={c.k} value={c.k} className="gap-2"><TipoIcone k={c.k} />{t(c.l)}</DropdownMenuRadioItem>)}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="mt-1.5 flex items-center justify-center gap-3">
          <button type="button" onClick={() => (ano !== null ? setAno(ano - 1) : irPara(vis - 1))} disabled={ano === null && vis <= 0} aria-label={t("cal.mesAnt")} className="grid size-7 place-items-center rounded-full opacity-80 hover:bg-brand-foreground/10 disabled:opacity-20"><ChevronLeft className="size-4" /></button>
          <span className="min-w-32 text-center text-sm font-medium first-letter:uppercase">{ano !== null ? ano : mv.d.toLocaleDateString(getLocale(), { month: "long", year: "numeric" })}</span>
          <button type="button" onClick={() => (ano !== null ? setAno(ano + 1) : irPara(vis + 1))} disabled={ano === null && vis >= meses.length - 1} aria-label={t("cal.mesProx")} className="grid size-7 place-items-center rounded-full opacity-80 hover:bg-brand-foreground/10 disabled:opacity-20"><ChevronRight className="size-4" /></button>
        </div>
      </header>
      {ano !== null && <VisaoAno ano={ano} hoje={hoje} dados={{ desde, ajustes: perfil?.gastos_mensais, cartoes, parcelas, comps, entradas, avulsos, confs, invCatId: invCat }} gastos={gastosConta}
        onMes={(m) => { const i = meses.findIndex((M) => M.a === ano && M.m === m); setAno(null); if (i >= 0) pendente.current = i; }} />}
      <div ref={ref} className={cn("min-h-0 flex-1 snap-x snap-mandatory overflow-auto overscroll-contain scroll-pl-6 text-[9px] [scrollbar-width:none]", ano !== null && "hidden")}>
        <div className="flex w-max min-w-full">
          <div className="sticky left-0 z-20 w-6 shrink-0 border-r bg-card text-center text-muted-foreground">
            <div className="sticky top-0 z-30 h-9 border-b bg-muted" />
            {Array.from({ length: 31 }, (_, i) => <div key={i} className={cn(rowH, "flex items-center justify-center border-b", mv.a === base.getFullYear() && mv.m === base.getMonth() && i + 1 === base.getDate() && "bg-primary font-bold text-primary-foreground")}>{i + 1}</div>)}
          </div>
          {meses.map((M) => (
            <div key={`${M.a}-${M.m}`} className="flex shrink-0 snap-start flex-col border-r-2 border-primary/30" style={{ width: largura || "calc(100vw - 1.5rem)" }}>
              <div className="sticky top-0 z-10 border-b bg-muted font-semibold">
                <div className="grid h-9" style={{ gridTemplateColumns: `repeat(${faixas.length}, 1fr)` }}>
                  {faixas.map((f) => <span key={f.k} className="flex min-w-0 flex-col items-center justify-center gap-0.5 border-l px-0.5 first:border-l-0"><TipoIcone k={f.k} /><span className="max-w-full truncate">{t(f.l)}</span></span>)}</div>
              </div>
              {Array.from({ length: 31 }, (_, i) => {
                if (i >= M.dias) return <div key={i} className={cn(rowH, "border-b bg-muted/40")} />;
                const d = iso(M.a, M.m, i + 1); const x = dia(d);
                return (
                  <div key={i} className={cn(rowH, "grid border-b text-right tabular-nums", d === hoje && "bg-primary/10 ring-1 ring-inset ring-primary/40")} style={{ gridTemplateColumns: `repeat(${faixas.length}, 1fr)` }}>
                    {faixas.map((f) => {
                      const v = x[f.k];
                      const cor = f.k === "comp" && x.atraso ? "text-destructive" : f.k === "comp" && x.breve ? "text-warning" : COR[f.k];
                      return <button key={f.k} type="button" onClick={() => setSel({ d, tipo: f.k })} aria-label={`${formatDate(d)} · ${t(f.l)}`}
                        className={cn("truncate border-l px-0.5 leading-5 active:bg-accent", cor, v > 0 && (x.feito(f.k) ? "font-bold" : "font-medium opacity-55"))}>{v > 0 ? `${f.k === "ent" ? "+" : f.k === "inv" ? "" : "−"}${f.k === "comp" && x.atraso ? "!" : ""}${compact(v)}` : ""}</button>;
                    })}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <footer className={cn("border-t bg-card px-4 py-2 text-xs", ano !== null && "hidden")}>
        <div className="flex justify-between"><span>{t("c.totEnt")}</span><span className="font-semibold text-income tabular-nums">+ {formatBRL(totE)}</span></div>
        <div className="flex justify-between"><span>{t("c.totSai")}</span><span className="font-semibold text-expense tabular-nums">− {formatBRL(totS)}</span></div>
        {totI > 0 && <div className="flex justify-between"><span>{t("c.inv")}</span><span className="font-semibold text-primary tabular-nums">{formatBRL(totI)}</span></div>}
        <p className="text-[10px] text-muted-foreground">{t("cal.legenda")}</p>
        <div className={cn("mt-1 flex justify-between rounded-lg px-2 py-1 text-sm font-bold", mostra >= 0 ? "bg-income/10 text-income" : "bg-destructive/10 text-destructive")}>
          <span>{t(ehMesAtual ? "cal.fimMes" : "c.perf")}</span><span className="tabular-nums">{mostra >= 0 ? "" : "− "}{formatBRL(Math.abs(mostra))}</span></div>
        {ehMesAtual && <p className="mt-0.5 text-[10px] text-muted-foreground">{t("cal.fimMesInfo", { s: formatBRL(saldoHoje), e: formatBRL(pendIn), p: formatBRL(pendOut + (totalMensal(perfil?.gastos_mensais) > 0 ? diarioRestante : 0)) })}</p>}
      </footer>
      {sel && <DiaDialog d={sel.d} tipo={sel.tipo} itens={dia(sel.d).its.filter((x) => x.tipo === sel.tipo)} onClose={() => setSel(null)} />}
    </div>
  );
}

const NOVO: Record<Tipo, Key> = { ent: "cal.novoEnt", av: "cal.novoAv", comp: "cal.novoComp", inv: "cal.novoInv", cart: "cal.novoCart" };
const ACAO: Record<Tipo, Key> = { ent: "cal.recebi", av: "cal.paguei", comp: "cal.paguei", inv: "cal.investi", cart: "cal.paguei" };

function DiaDialog({ d, tipo, itens, onClose }: { d: string; tipo: Tipo; itens: ItemAgenda[]; onClose: () => void }) {
  const refresh = useRefresh(); const { data: perfil } = usePerfil(); const { data: cats = [] } = useCategorias(); const { data: topicos = [] } = useTopicos();
  const { data: entradas = [] } = useEntradas();
  const cartoes = cartoesDe(cats, perfil?.gastos_mensais); const [cartaoId, setCartaoId] = useState("");
  const hoje = todayISO();
  const [desc, setDesc] = useState(""); const [valor, setValor] = useState(""); const [topico, setTopico] = useState("");
  const [rep, setRep] = useState<"uma" | "vezes" | "sempre">("uma"); const [vezes, setVezes] = useState("12");
  const [busy, setBusy] = useState(false);
  const [apagar, setApagar] = useState<string | null>(null);
  const [ed, setEd] = useState<{ key: string; descricao: string; valor: string; data: string } | null>(null);
  const [inicio, setInicio] = useState(d);
  const [datas, setDatas] = useState<Record<string, string>>({}); const [valores, setValores] = useState<Record<string, string>>({});

  async function rodar(f: () => Promise<void>) {
    setBusy(true);
    try { await f(); refresh(); } catch (err) { toast.error((err as Error).message); } finally { setBusy(false); }
  }
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); const v = lerValor(valor);
    if (!(v > 0)) return void toast.error(t("common.valorInvalido"));
    const n = rep === "uma" ? 1 : rep === "sempre" ? null : parseInt(vezes);
    if (n !== null && !(n >= 1 && n <= 999)) return void toast.error(t("cal.vezesInvalido"));
    await rodar(async () => {
      await registrar({ tipo, descricao: desc.trim(), valor: v, data: inicio || d, vezes: n, topicoId: topico || null, cartaoId: cartaoId || null }, cats);
      toast.success(t("common.salvo")); setDesc(""); setValor(""); setRep("uma");
    });
  }
  const opt = (on: boolean) => cn("rounded-xl border px-3 py-2 text-left text-sm", on && "border-primary bg-accent font-medium");

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="first-letter:uppercase">{formatLongDate(fromISO(d))}</DialogTitle></DialogHeader>
        <div className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2 text-sm font-semibold">
          <TipoIcone k={tipo} className="size-6" /><span className="flex-1">{t(NOME_TIPO[tipo])}</span>
          {itens.length > 0 && <span className={cn("tabular-nums", COR[tipo])}>{tipo === "ent" ? "+ " : tipo === "inv" ? "" : "− "}{formatBRL(itens.reduce((s2, x) => s2 + x.valor, 0))}</span>}
        </div>
        {!itens.length && <p className="py-2 text-center text-sm text-muted-foreground">{t("cal.nadaTipo")}</p>}
        <div className="divide-y">
          {itens.map((it) => (
            <div key={it.key} className="space-y-2 py-3">
              <div className="flex items-start gap-2">
                <TipoIcone k={it.tipo} className="mt-0.5 size-8" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{it.titulo}</p>
                  <p className="text-xs text-muted-foreground">{it.sub ? `${it.sub} · ` : ""}{it.confirmado ? t("cal.feito", { d: formatDate(it.data) }) : t("cal.prevista", { d: formatDate(it.prevista) })}{it.confirmado && it.valor !== it.previsto ? ` · ${t("cal.previstoV", { v: formatBRL(it.previsto) })}` : ""}</p>
                </div>
                <span className={cn("font-semibold tabular-nums", COR[it.tipo])}>{it.tipo === "ent" ? "+ " : it.tipo === "inv" ? "" : "− "}{formatBRL(it.valor)}</span>
                {it.tipo === "cart" ? <Link to="/cartoes" aria-label={t("c.cartao")} className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"><Pencil className="size-4" /></Link>
                  : it.tipo === "comp" && it.compromissoId
                  ? <Link to="/compromissos/$id" params={{ id: it.compromissoId }} aria-label={t("common.editar")} className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"><Pencil className="size-4" /></Link>
                  : <button type="button" aria-label={t("common.editar")} onClick={() => setEd(ed?.key === it.key ? null : { key: it.key, descricao: it.titulo, valor: paraValor(it.previsto), data: it.tipo === "ent" ? (entradas.find((e) => e.id === it.ref)?.data_recebimento ?? it.prevista) : it.prevista })}
                    className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"><Pencil className="size-4" /></button>}
                {it.tipo !== "cart" && <button type="button" aria-label={t("common.excluir")} onClick={() => setApagar(apagar === it.key ? null : it.key)} className="-mr-1 grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"><Trash2 className="size-4" /></button>}
              </div>
              {ed?.key === it.key && (
                <div className="space-y-2 rounded-xl border bg-muted/50 p-2">
                  <Input value={ed.descricao} onChange={(e) => setEd({ ...ed, descricao: e.target.value })} aria-label={t("cal.descricao")} className="h-8" />
                  <div className="flex gap-2">
                    <MoneyInput value={ed.valor} onChange={(e) => setEd({ ...ed, valor: e.target.value })} aria-label={t("common.valor")} className="h-8 w-28" />
                    <Input type="date" value={ed.data} onChange={(e) => setEd({ ...ed, data: e.target.value })} aria-label={t("cal.data")} className="h-8 flex-1" />
                  </div>
                  {it.tipo === "ent" && entradas.find((e) => e.id === it.ref)?.recorrente && <p className="text-[11px] text-muted-foreground">{t("cal.editarSerie")}</p>}
                  <div className="flex gap-2">
                    <Button size="sm" disabled={busy} onClick={() => {
                      const v = lerValor(ed.valor);
                      if (!(v > 0) || !ed.descricao.trim() || !ed.data) return void toast.error(t("comp.confira"));
                      void rodar(async () => { await editar(it, { descricao: ed.descricao.trim(), valor: v, data: ed.data }); setEd(null); toast.success(t("common.salvo")); });
                    }}>{t("common.salvar")}</Button>
                    <Button size="sm" variant="ghost" onClick={() => setEd(null)}>{t("common.cancelar")}</Button>
                  </div>
                </div>
              )}
              {apagar === it.key && (
                <div className="space-y-2 rounded-xl border border-destructive/40 bg-destructive/5 p-2 text-xs">
                  <p className="font-medium">{t("cal.excluirQual")}</p>
                  <div className="grid gap-1.5">
                    {(["este", "proximos", "todos"] as const).map((m) => (
                      <Button key={m} size="sm" variant={m === "este" ? "destructive" : "outline"} disabled={busy} className="justify-start"
                        onClick={() => rodar(async () => { await excluir(it, m, perfil); setApagar(null); toast.success(t("common.removido")); })}>
                        {t(`cal.excluir.${m}.${it.tipo === "comp" ? "comp" : "mov"}` as Key)}</Button>
                    ))}
                    <Button size="sm" variant="ghost" onClick={() => setApagar(null)}>{t("common.cancelar")}</Button>
                  </div>
                </div>
              )}
              {it.confirmado ? (
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1 text-income"><Check className="size-4" />{t(ACAO[it.tipo])}</span>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => rodar(() => desfazer(it, perfil))}>{t("comp.desfazer")}</Button>
                </div>
              ) : (
                <div className="flex items-end gap-2">
                  <label className="flex-1 text-[11px] text-muted-foreground">{t("cal.data")}
                    <Input type="date" value={datas[it.key] ?? hoje} onChange={(e) => setDatas({ ...datas, [it.key]: e.target.value })} className="h-8" /></label>
                  <label className="w-24 text-[11px] text-muted-foreground">{t("cal.valorReal")}
                    <MoneyInput value={valores[it.key] ?? paraValor(it.valor)} onChange={(e) => setValores({ ...valores, [it.key]: e.target.value })} className="h-8" /></label>
                  <Button size="sm" disabled={busy} onClick={() => {
                    const v = lerValor((valores[it.key] ?? paraValor(it.valor)));
                    if (!(v > 0)) return void toast.error(t("common.valorInvalido"));
                    void rodar(() => confirmar(it, datas[it.key] || hoje, perfil, v));
                  }}>{t(ACAO[it.tipo])}</Button>
                </div>
              )}
            </div>
          ))}
        </div>
        <form onSubmit={salvar} className="space-y-3 border-t pt-3">
          <p className="flex items-center gap-2 text-sm font-semibold"><TipoIcone k={tipo} className="size-5" />{t(NOVO[tipo])}</p>
          <F l={t("cal.descricao")} id="cd"><Input id="cd" required value={desc} onChange={(e) => setDesc(e.target.value)} /></F>
          <F l={t("common.valor")} id="cv"><MoneyInput id="cv" required value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" /></F>
          <F l={t("cal.comecaEm")} id="ci"><Input id="ci" type="date" required value={inicio} onChange={(e) => setInicio(e.target.value)} /></F>
          {tipo === "cart" && (cartoes.length
            ? <F l={t("c.cartao")} id="cc"><select id="cc" required value={cartaoId} onChange={(e) => setCartaoId(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">{t("cart.escolha")}</option>{cartoes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></F>
            : <Link to="/cartoes" className="block rounded-xl bg-violet-500/10 px-3 py-2 text-sm text-violet-700 dark:text-violet-300">{t("cart.nenhumCriar")}</Link>)}
          {tipo === "cart" && <p className="text-[11px] text-muted-foreground">{t("cart.dicaValor")}</p>}
          {tipo === "comp" && <F l={t("comp.topico")} id="ct"><select id="ct" value={topico} onChange={(e) => setTopico(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">{t("topico.sem")}</option>{topicos.map((tp) => <option key={tp.id} value={tp.id}>{tp.nome}</option>)}</select></F>}
          <p className="text-sm font-medium">{t("cal.repete")}</p>
          <div className="grid gap-2">
            <button type="button" onClick={() => setRep("uma")} className={opt(rep === "uma")}>{t("cal.unica")}</button>
            <div className={cn(opt(rep === "vezes"), "flex items-center gap-2")} onClick={() => setRep("vezes")}>
              <span>{t("cal.vezes")}</span>
              <Input type="number" min={2} max={999} inputMode="numeric" value={vezes} onFocus={() => setRep("vezes")} onChange={(e) => setVezes(e.target.value)} className="h-8 w-20" aria-label={t("cal.meses")} />
              <span>{t("cal.meses")}</span>
            </div>
            <button type="button" onClick={() => setRep("sempre")} className={opt(rep === "sempre")}>{t("cal.semFim")}
              {rep === "sempre" && tipo !== "ent" && <span className="block text-xs font-normal text-muted-foreground">{t("cal.semFimInfo")}</span>}</button>
          </div>
          <Button type="submit" disabled={busy} className="w-full">{busy ? t("common.salvando") : t("cal.registrar")}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Whole-year overview: one line per month with income, outflows, investments and the month's result. Tap a month to open it. */
function VisaoAno({ ano, hoje, dados, gastos, onMes }: {
  ano: number; hoje: string; dados: Omit<Parameters<typeof montarAgenda>[0], "de" | "ate">; gastos: { data: string; valor: number }[]; onMes: (m: number) => void;
}) {
  const itens = useMemo(() => montarAgenda({ ...dados, de: `${ano}-01-01`, ate: `${ano}-12-31` }), [ano, dados]);
  const linhas = Array.from({ length: 12 }, (_, m) => {
    const pre = `${ano}-${String(m + 1).padStart(2, "0")}`;
    const its = itens.filter((x) => x.data.startsWith(pre));
    const soma = (f: (x: ItemAgenda) => boolean) => its.filter(f).reduce((s, x) => s + x.valor, 0);
    const ent = soma((x) => x.tipo === "ent"), inv = soma((x) => x.tipo === "inv");
    const sai = soma((x) => x.tipo === "av" || x.tipo === "comp" || x.tipo === "cart") + gastos.filter((g) => g.data.startsWith(pre)).reduce((s, g) => s + Number(g.valor), 0);
    const antes = !!dados.desde && `${pre}-31` < dados.desde;
    const saiPrev = its.filter((x) => (x.tipo === "av" || x.tipo === "comp" || x.tipo === "cart") && !x.confirmado).reduce((s, x) => s + x.valor, 0);
    return { m, pre, ent, sai, saiPrev, inv, res: ent - sai, antes };
  });
  const max = Math.max(1, ...linhas.map((l) => Math.max(l.ent, l.sai)));
  const [aberto, setAberto] = useState<number | null>(null);
  /** What makes up a month's outflows: grouped by name, split into confirmed and still planned. */
  const detalhe = (pre: string, entradas: boolean) => {
    const m = new Map<string, { titulo: string; tipo: Tipo; pago: number; previsto: number; n: number }>();
    for (const x of itens) if (x.data.startsWith(pre) && (x.tipo === "ent") === entradas) {
      const k = x.tipo + x.titulo; const g = m.get(k) ?? { titulo: x.titulo, tipo: x.tipo, pago: 0, previsto: 0, n: 0 };
      if (x.confirmado) g.pago += x.valor; else g.previsto += x.valor; g.n++; m.set(k, g);
    }
    return [...m.values()].sort((a, b) => b.pago + b.previsto - (a.pago + a.previsto));
  };
  const tot = linhas.reduce((a, l) => ({ ent: a.ent + l.ent, sai: a.sai + l.sai, inv: a.inv + l.inv }), { ent: 0, sai: 0, inv: 0 });
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
      <div className="space-y-2">
        {linhas.some((l) => l.antes) && (() => {
          // Months before the person started are folded into one line.
          const ant = linhas.filter((l) => l.antes); const nome = (m: number) => new Date(ano, m, 1).toLocaleDateString(getLocale(), { month: "long" });
          return <div className="flex items-center justify-between rounded-2xl border border-dashed px-3 py-2 text-xs text-muted-foreground">
            <span className="first-letter:uppercase">{ant.length > 1 ? `${nome(ant[0]!.m)} – ${nome(ant.at(-1)!.m)}` : nome(ant[0]!.m)}</span><span>{t("cal.antesApp")}</span></div>;
        })()}
        {linhas.filter((l) => !l.antes).map((l) => (
          <button key={l.m} type="button" onClick={() => onMes(l.m)} className={cn("card-soft block w-full p-3 text-left", l.pre === hoje.slice(0, 7) && "ring-2 ring-primary/50")}>
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold first-letter:uppercase">{new Date(ano, l.m, 1).toLocaleDateString(getLocale(), { month: "long" })}</span>
              <span className={cn("text-sm font-bold tabular-nums", l.res >= 0 ? "text-income" : "text-destructive")}>{l.res >= 0 ? "+" : "−"} {formatBRL(Math.abs(l.res))}</span>
            </div>
            {(l.ent > 0 || l.sai > 0) && <div className="mt-2 space-y-1">
              <div className="h-1.5 rounded-full bg-income" style={{ width: `${(l.ent / max) * 100}%` }} />
              <div className="h-1.5 rounded-full bg-expense" style={{ width: `${(l.sai / max) * 100}%` }} />
            </div>}
            <div className="mt-1.5 flex flex-wrap gap-x-3 text-[11px] tabular-nums text-muted-foreground">
              <span className="text-income">+ {formatBRL(l.ent)}</span><span className="text-expense">− {formatBRL(l.sai)}{l.saiPrev > 0 ? <span className="text-muted-foreground"> ({t("cal.dosQuais", { v: formatBRL(l.saiPrev) })})</span> : null}</span>
              {l.inv > 0 && <span className="text-primary">{t("c.inv")}: {formatBRL(l.inv)}</span>}
              {(l.sai > 0 || l.ent > 0) && <span role="button" tabIndex={0} className="ml-auto font-medium text-primary underline-offset-2 hover:underline"
                onClick={(e) => { e.stopPropagation(); setAberto(aberto === l.m ? null : l.m); }}
                onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); setAberto(aberto === l.m ? null : l.m); } }}>{t(aberto === l.m ? "cal.ocultar" : "cal.composicao")}</span>}
            </div>
            {aberto === l.m && (
              <div className="mt-2 space-y-2 text-xs" onClick={(e) => e.stopPropagation()}>
                {([true, false] as const).map((ent) => {
                  const gs = detalhe(l.pre, ent); if (!gs.length) return null;
                  return (
                    <div key={String(ent)} className="rounded-xl bg-muted/60 px-3 py-1">
                      <p className={cn("flex justify-between py-1 font-semibold", ent ? "text-income" : "text-expense")}>
                        <span>{t(ent ? "c.entradas" : "c.saidas")}</span><span className="tabular-nums">{ent ? "+" : "−"} {formatBRL(ent ? l.ent : l.sai + l.inv)}</span></p>
                      <div className="divide-y border-t">
                        {gs.map((g) => (
                          <div key={g.tipo + g.titulo} className="flex items-center gap-2 py-1.5">
                            <TipoIcone k={g.tipo} className="size-4" />
                            <span className="min-w-0 flex-1 truncate">{g.titulo}{g.n > 1 ? ` ×${g.n}` : ""}</span>
                            {g.pago > 0 && <span className="tabular-nums font-semibold">{t(ent ? "cal.recebido" : "cal.pago")} {formatBRL(g.pago)}</span>}
                            {g.previsto > 0 && <span className="tabular-nums text-muted-foreground">{t(ent ? "cal.aReceber" : "cal.aPagar")} {formatBRL(g.previsto)}</span>}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </button>
        ))}
      </div>
      <div className="mt-3 rounded-2xl bg-card p-3 text-xs">
        <div className="flex justify-between"><span>{t("cal.anoEnt")}</span><span className="font-semibold text-income tabular-nums">+ {formatBRL(tot.ent)}</span></div>
        <div className="flex justify-between"><span>{t("cal.anoSai")}</span><span className="font-semibold text-expense tabular-nums">− {formatBRL(tot.sai)}</span></div>
        {tot.inv > 0 && <div className="flex justify-between"><span>{t("c.inv")}</span><span className="font-semibold text-primary tabular-nums">{formatBRL(tot.inv)}</span></div>}
        <div className={cn("mt-1 flex justify-between rounded-lg px-2 py-1 text-sm font-bold", tot.ent - tot.sai >= 0 ? "bg-income/10 text-income" : "bg-destructive/10 text-destructive")}>
          <span>{t("c.perf")}</span><span className="tabular-nums">{tot.ent - tot.sai >= 0 ? "+" : "−"} {formatBRL(Math.abs(tot.ent - tot.sai))}</span></div>
      </div>
    </div>
  );
}

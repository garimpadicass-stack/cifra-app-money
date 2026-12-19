import { createFileRoute, Link } from "@tanstack/react-router";
import { MoneyInput } from "@/components/cifra/MoneyInput";
import { lerValor, paraValor } from "@/lib/valor";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { PageHeader } from "@/components/cifra/AppShell";
import { Button } from "@/components/ui/button";
import { useAvulsos, useCategorias, useCompromissos, useConfirmacoes, useEntradas, useParcelas, usePerfil, useRefresh, useReservas } from "@/lib/queries";
import { montarAgenda, type ItemAgenda } from "@/lib/agenda";
import { confirmar, invCategoriaId, registrar } from "@/lib/acoes";
import { cartoesDe, faturas } from "@/lib/cartao";
import { formatBRL, formatDate, formatLongDate, todayISO, type Compromisso, type Parcela } from "@/lib/finance";
import { ajusteParaSaldo, inicioDiario, realDoDia, saldoApp, totalMensal, valorDiario } from "@/lib/diario";
import { supabase } from "@/lib/supabase";
import { Input } from "@/components/ui/input";
import { useEffect, useState } from "react";
import { ArrowDown, Bell, CalendarCheck } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
  const { data: avulsos = [] } = useAvulsos(); const { data: cats = [] } = useCategorias();
  const { data: confs = [] } = useConfirmacoes(); const { data: perfil } = usePerfil(); const { data: reservas = [] } = useReservas();
  const refresh = useRefresh();
  const hoje = todayISO();
  const g = perfil?.gastos_mensais;
  // The daily budget is already taken out of the balance every day (see lib/diario).
  const saldo = saldoApp(confs, g, hoje);
  const cartoes = cartoesDe(cats, g);
  const doDia = montarAgenda({ de: hoje, ate: hoje, ajustes: g, cartoes, parcelas, comps, entradas, avulsos, confs, invCatId: invCategoriaId(cats) });
  const saidas = doDia.filter((x) => x.tipo !== "ent"); const ents = doDia.filter((x) => x.tipo === "ent");
  const emerg = reservas.find((r) => /emerg/i.test(r.nome));
  async function ok(it: ItemAgenda) {
    try { await confirmar(it, hoje, perfil); refresh(); } catch (e) { toast.error((e as Error).message); }
  }

  return (
    <>
      <PageHeader title={saudacao(perfil?.apelido ?? "")} subtitle={formatLongDate(new Date())} />
      <div className="-mt-5 space-y-4 px-4">
        <section className="card-soft p-4">
          <p className="text-xs text-muted-foreground">{t("home.saldo")}</p>
          <p className={cn("mt-1 text-3xl font-bold tabular-nums", saldo < 0 ? "text-expense" : "text-foreground")}>{saldo < 0 ? "− " : ""}{formatBRL(Math.abs(saldo))}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t("h.saldoInfo")}</p>
          <AjustarSaldo confs={confs} hoje={hoje} />
          <ContasDoMes parcelas={parcelas} comps={comps} saldo={saldo} hoje={hoje} faturasAbertas={faturas(cartoes, avulsos, confs).filter((f) => !f.paga && f.vencimento.slice(0, 7) <= hoje.slice(0, 7))} />
        </section>
        <Lembretes parcelas={parcelas} comps={comps} faturasAbertas={faturas(cartoes, avulsos, confs).filter((f) => !f.paga)} hoje={hoje} />
        <NovoAvulso />
        <Diario />
        <Bloco titulo={t("h.parcHoje")}>
          {!saidas.length && <Vazio />}
          {saidas.map((it) => (
            <Linha key={it.key} titulo={it.titulo} sub={it.sub} valor={it.valor} dir="out" ok={it.confirmado} okLabel={t(it.tipo === "inv" ? "cal.investi" : "h.pago")} onOk={() => ok(it)} />))}
        </Bloco>
        <Bloco titulo={t("h.entHoje")}>
          {!ents.length && <Vazio />}
          {ents.map((it) => (
            <Linha key={it.key} titulo={it.titulo} valor={it.valor} dir="in" ok={it.confirmado} okLabel={t("h.recebido")} onOk={() => ok(it)} />))}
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
function Linha({ titulo, sub, valor, dir, ok, okLabel, onOk }: { titulo: string; sub?: string | undefined; valor: number; dir: "in" | "out"; ok?: boolean; okLabel?: string; onOk?: () => void }) {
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

/** Today's daily budget: already taken from the balance; at the end of the day the person says what they really spent. */
function Diario() {
  const { data: perfil } = usePerfil(); const refresh = useRefresh(); const [v, setV] = useState(""); const [busy, setBusy] = useState(false);
  const hoje = todayISO(); const g = perfil?.gastos_mensais;
  if (!perfil) return null;
  const ini = inicioDiario(g);
  if (totalMensal(g) <= 0 || !ini) return (
    <button type="button" onClick={() => window.dispatchEvent(new Event("cifra-diario"))} className="card-soft flex w-full items-center gap-3 p-4 text-left">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><CalendarCheck className="size-5" /></span>
      <span><span className="block font-semibold">{t("d.configurar")}</span><span className="block text-xs text-muted-foreground">{t("d.configurarD")}</span></span>
    </button>
  );
  if (ini > hoje) return null;
  const orc = valorDiario(g, hoje); const real = realDoDia(g, hoje);
  async function salvar(valor: number | null) {
    if (!perfil) return; setBusy(true);
    const novo: Record<string, number> = { ...(perfil.gastos_mensais ?? {}) };
    if (valor === null) delete novo[`d:${hoje}`]; else novo[`d:${hoje}`] = valor;
    const { error } = await supabase.from("perfis").update({ gastos_mensais: novo }).eq("user_id", perfil.user_id);
    setBusy(false); if (error) return void toast.error(error.message); setV(""); refresh();
  }
  function gastei() { const n = lerValor(v); if (!(n >= 0) || v.trim() === "") return void toast.error(t("common.valorInvalido")); void salvar(n); }
  const dif = real !== undefined ? orc - real : 0;
  return (
    <section className="card-soft p-4">
      <div className="flex items-center justify-between"><h2 className="font-semibold">{t("d.titulo")}</h2><span className="font-semibold tabular-nums text-expense">− {formatBRL(real ?? orc)}</span></div>
      {real === undefined ? <>
        <p className="mt-1 text-xs text-muted-foreground">{t("d.desc")}</p>
        <div className="mt-3 flex gap-2">
          <MoneyInput placeholder={paraValor(orc)} value={v} onChange={(e) => setV(e.target.value)} className="h-9" aria-label={t("common.valor")} />
          <Button size="sm" className="h-9" disabled={busy} onClick={gastei}>{t("d.gastei")}</Button>
          <Button size="sm" variant="outline" className="h-9" disabled={busy} onClick={() => salvar(0)}>{t("d.nada")}</Button>
        </div>
      </> : (
        <div className="mt-1 flex items-center justify-between text-xs">
          <span className={cn(dif >= 0 ? "text-income" : "text-destructive")}><Check className="mr-1 inline size-3.5" />{t("d.confirmado", { v: formatBRL(real) })} · {dif >= 0 ? t("d.sobrou", { v: formatBRL(dif) }) : t("d.passou", { v: formatBRL(-dif) })}</span>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => salvar(null)}>{t("comp.desfazer")}</Button>
        </div>
      )}
    </section>
  );
}

/** Big, obvious button to log a one-off payment (a chocolate, a leftover installment…) already paid: it hits the balance and the calendar. */
function NovoAvulso() {
  const refresh = useRefresh(); const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  const { data: perfil } = usePerfil(); const { data: cats = [] } = useCategorias(); const cartoes = cartoesDe(cats, perfil?.gastos_mensais);
  const [forma, setForma] = useState("debito"); const [parc, setParc] = useState("1");
  useEffect(() => { const abrir = () => setOpen(true); window.addEventListener("cifra-avulso", abrir); return () => window.removeEventListener("cifra-avulso", abrir); }, []);
  const [desc, setDesc] = useState(""); const [valor, setValor] = useState(""); const [data, setData] = useState(todayISO());
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); const v = lerValor(valor);
    if (!(v > 0) || !desc.trim()) return void toast.error(t("common.valorInvalido"));
    if (forma !== "debito") {
      // On a credit card: becomes a card purchase (in installments if asked); it leaves the balance when the bill is paid.
      setBusy(true);
      try { await registrar({ tipo: "cart", descricao: desc.trim(), valor: v, data, vezes: Math.max(1, parseInt(parc) || 1), cartaoId: forma }, cats); toast.success(t("cart.compraSalva")); setDesc(""); setValor(""); setData(todayISO()); setOpen(false); refresh(); }
      catch (err) { toast.error((err as Error).message); } finally { setBusy(false); }
      return;
    }
    setBusy(true);
    const { data: a, error } = await supabase.from("avulsos").insert({ descricao: desc.trim(), valor: v, data, categoria_id: null }).select("id").single();
    const r = error ? null : await supabase.from("confirmacoes").insert({ tipo: "saida", origem_id: (a as { id: string }).id, data, valor: v });
    setBusy(false);
    if (error || r?.error) return void toast.error((error ?? r?.error)!.message);
    toast.success(t("av.salvo")); setDesc(""); setValor(""); setData(todayISO()); setOpen(false); refresh();
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-3 rounded-2xl bg-income p-4 text-left text-white shadow-md active:scale-[0.99]">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/20"><ArrowDown className="size-6" strokeWidth={3} /></span>
        <span className="flex-1"><span className="block text-base font-bold">{t("av.registrar")}</span><span className="block text-xs opacity-90">{t("av.registrarD")}</span></span>
        <span className="text-2xl font-light">+</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("av.registrar")}</DialogTitle></DialogHeader>
          <form onSubmit={salvar} className="space-y-3">
            <label className="block space-y-1 text-sm font-medium">{t("common.descricao")}<Input autoFocus required value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={t("av.ex")} /></label>
            <label className="block space-y-1 text-sm font-medium">{t("common.valor")}<MoneyInput required value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" /></label>
            <div className="space-y-1.5 text-sm font-medium">{t("av.comoPagou")}
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setForma("debito")} className={cn("rounded-xl border py-2 text-xs", forma === "debito" && "border-primary bg-accent font-semibold")}>{t("av.debito")}</button>
                <button type="button" onClick={() => setForma(cartoes[0]?.id ?? "sem")} className={cn("rounded-xl border py-2 text-xs", forma !== "debito" && "border-violet-500 bg-violet-500/10 font-semibold")}>{t("av.credito")}</button>
              </div>
              {forma !== "debito" && (cartoes.length ? <div className="flex gap-2">
                <select value={forma} onChange={(e) => setForma(e.target.value)} className="h-10 flex-1 rounded-md border bg-background px-3 text-sm font-normal">{cartoes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
                <Input type="number" min={1} max={99} value={parc} onChange={(e) => setParc(e.target.value)} className="h-10 w-20" aria-label={t("ini.parcelas")} />
                <span className="self-center text-xs font-normal text-muted-foreground">x</span>
              </div> : <Link to="/cartoes" onClick={() => setOpen(false)} className="block rounded-xl bg-violet-500/10 px-3 py-2 text-xs font-normal text-violet-700">{t("cart.nenhumCriar")}</Link>)}
            </div>
            <label className="block space-y-1 text-sm font-medium">{t("av.data")}<Input type="date" required value={data} onChange={(e) => setData(e.target.value)} /></label>
            <Button type="submit" disabled={busy || forma === "sem"} className="h-11 w-full rounded-xl">{busy ? t("common.salvando") : t("common.salvar")}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * Reminder under the balance: bills of this month (and overdue ones) not paid yet, so the balance is not read as money free to spend.
 * Marking an installment as paid takes it out of here and out of the balance at the same time.
 */
function ContasDoMes({ parcelas, comps, saldo, hoje, faturasAbertas }: { parcelas: Parcela[]; comps: Compromisso[]; saldo: number; hoje: string; faturasAbertas: ReturnType<typeof faturas> }) {
  const [ver, setVer] = useState(false);
  const byId = new Map(comps.filter((c) => !c.encerrado).map((c) => [c.id, c]));
  const mes = hoje.slice(0, 7);
  const abertas = parcelas.filter((p) => byId.has(p.compromisso_id) && p.situacao !== "paga" && p.vencimento.slice(0, 7) <= mes)
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  if (!abertas.length && !faturasAbertas.length) return <p className="mt-3 rounded-xl bg-income/10 px-3 py-2 text-xs font-medium text-income"><Check className="mr-1 inline size-3.5" />{t("h.contasEmDia")}</p>;
  const total = abertas.reduce((s, p) => s + Number(p.valor), 0) + faturasAbertas.reduce((s, f) => s + f.total, 0); const livre = saldo - total;
  return (
    <div className="mt-3 rounded-xl bg-warning/10 px-3 py-2 text-xs">
      <button type="button" onClick={() => setVer(!ver)} className="flex w-full items-center justify-between gap-2 text-left">
        <span className="font-medium text-foreground">{t("h.contasFalta", { n: abertas.length + faturasAbertas.length })}</span>
        <span className="font-bold tabular-nums text-expense">− {formatBRL(total)}</span>
      </button>
      <p className="mt-0.5 text-muted-foreground">{t("h.contasLivre")}: <span className={cn("font-semibold tabular-nums", livre < 0 ? "text-destructive" : "text-foreground")}>{livre < 0 ? "− " : ""}{formatBRL(Math.abs(livre))}</span>
        <button type="button" onClick={() => setVer(!ver)} className="ml-2 font-medium text-primary">{t(ver ? "cal.ocultar" : "h.contasVer")}</button></p>
      {ver && <div className="mt-2 divide-y border-t">
        {abertas.map((p) => (
          <Link key={p.id} to="/compromissos/$id" params={{ id: p.compromisso_id }} className="flex items-center justify-between gap-2 py-1.5">
            <span className="min-w-0 truncate">{byId.get(p.compromisso_id)?.nome} <span className={cn("text-muted-foreground", p.vencimento < hoje && "font-semibold text-destructive")}>· {p.vencimento < hoje ? t("h.venceu", { d: formatDate(p.vencimento) }) : t("comp.vence", { d: formatDate(p.vencimento) })}</span></span>
            <span className="shrink-0 tabular-nums">{formatBRL(Number(p.valor))}</span>
          </Link>
        ))}
        {faturasAbertas.map((f) => (
          <Link key={f.cartao.id + f.vencimento} to="/cartoes" className="flex items-center justify-between gap-2 py-1.5">
            <span className="min-w-0 truncate">{t("cart.faturaDe", { c: f.cartao.nome })} <span className={cn("text-muted-foreground", f.vencimento < hoje && "font-semibold text-destructive")}>· {f.vencimento < hoje ? t("h.venceu", { d: formatDate(f.vencimento) }) : t("comp.vence", { d: formatDate(f.vencimento) })}</span></span>
            <span className="shrink-0 tabular-nums">{formatBRL(f.total)}</span>
          </Link>
        ))}
      </div>}
    </div>
  );
}

/** "What I really have in the account now": sets the balance to that amount without creating any income or outflow. */
function AjustarSaldo({ confs, hoje }: { confs: { tipo: "entrada" | "saida"; valor: number }[]; hoje: string }) {
  const { data: perfil } = usePerfil(); const refresh = useRefresh();
  const [aberto, setAberto] = useState(false); const [v, setV] = useState(""); const [neg, setNeg] = useState(false); const [busy, setBusy] = useState(false);
  async function salvar() {
    const n = lerValor(v); if (!perfil || !(n >= 0) || v.trim() === "") return void toast.error(t("common.valorInvalido"));
    const g = perfil.gastos_mensais ?? {};
    setBusy(true);
    const { error } = await supabase.from("perfis").update({ gastos_mensais: { ...g, _ajuste: ajusteParaSaldo(neg ? -n : n, confs, g, hoje) } }).eq("user_id", perfil.user_id);
    setBusy(false); if (error) return void toast.error(error.message);
    toast.success(t("h.saldoAjustado")); setAberto(false); setV(""); refresh();
  }
  if (!aberto) return <button type="button" onClick={() => setAberto(true)} className="mt-2 text-xs font-medium text-primary">{t("h.ajustarSaldo")}</button>;
  return (
    <div className="mt-2 space-y-2 rounded-xl border p-3 text-sm">
      <p className="font-medium">{t("h.ajustarPergunta")}</p>
      <div className="grid grid-cols-2 gap-2">
        {[false, true].map((x) => <button key={String(x)} type="button" onClick={() => setNeg(x)} className={cn("rounded-lg border py-1.5 text-xs", neg === x && "border-primary bg-accent font-medium")}>{t(x ? "ini.negativo" : "ini.positivo")}</button>)}
      </div>
      <div className="flex gap-2">
        <MoneyInput autoFocus  placeholder="0,00" value={v} onChange={(e) => setV(e.target.value)} className="h-9" aria-label={t("common.valor")} />
        <Button size="sm" className="h-9" disabled={busy} onClick={salvar}>{t("common.salvar")}</Button>
        <Button size="sm" variant="ghost" className="h-9" onClick={() => setAberto(false)}>{t("common.cancelar")}</Button>
      </div>
      <p className="text-[11px] text-muted-foreground">{t("h.ajustarInfo")}</p>
    </div>
  );
}

/**
 * Reminders inside the app: bills and card bills due today or tomorrow, and in the evening a nudge to log
 * one-off spending and confirm the daily budget. (Phone notifications need the app installed from the store.)
 */
function Lembretes({ parcelas, comps, faturasAbertas, hoje }: { parcelas: Parcela[]; comps: Compromisso[]; faturasAbertas: ReturnType<typeof faturas>; hoje: string }) {
  const { data: perfil } = usePerfil(); const g = perfil?.gastos_mensais;
  const amanha = new Date(); amanha.setDate(amanha.getDate() + 1); const am = `${amanha.getFullYear()}-${String(amanha.getMonth() + 1).padStart(2, "0")}-${String(amanha.getDate()).padStart(2, "0")}`;
  const nomes = new Map(comps.filter((c) => !c.encerrado).map((c) => [c.id, c.nome]));
  const vencendo = [
    ...parcelas.filter((p) => nomes.has(p.compromisso_id) && p.situacao !== "paga" && (p.vencimento === hoje || p.vencimento === am)).map((p) => ({ k: p.id, n: nomes.get(p.compromisso_id)!, d: p.vencimento, v: Number(p.valor) })),
    ...faturasAbertas.filter((f) => f.vencimento === hoje || f.vencimento === am).map((f) => ({ k: f.cartao.id + f.vencimento, n: t("cart.faturaDe", { c: f.cartao.nome }), d: f.vencimento, v: f.total })),
  ];
  const noite = new Date().getHours() >= 18;
  const diarioPendente = noite && totalMensal(g) > 0 && realDoDia(g, hoje) === undefined;
  if (!vencendo.length && !noite) return null;
  return (
    <section className="card-soft space-y-2 border border-warning/40 p-4 text-sm">
      <h2 className="flex items-center gap-2 font-semibold"><Bell className="size-4 text-warning" />{t("lem.titulo")}</h2>
      {vencendo.map((x) => <p key={x.k} className="flex justify-between gap-2"><span>{x.n} · {t(x.d === hoje ? "lem.venceHoje" : "lem.venceAmanha")}</span><span className="tabular-nums font-medium">{formatBRL(x.v)}</span></p>)}
      {noite && <button type="button" onClick={() => window.dispatchEvent(new Event("cifra-avulso"))} className="block text-left text-primary">{t("lem.avulso")}</button>}
      {diarioPendente && <p className="text-muted-foreground">{t("lem.diario")}</p>}
    </section>
  );
}

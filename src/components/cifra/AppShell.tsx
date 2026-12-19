import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { toast } from "sonner";
import { UtensilsCrossed, CalendarCheck, CalendarDays, CircleDollarSign, CreditCard, HelpCircle, Home, ListChecks, Menu, MousePointerClick, PiggyBank, LogOut, Moon, Sparkles, UserRound, Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { LangProvider, t, useLang, type Key } from "@/lib/i18n";
import { FLAGS, isLang, type Lang } from "@/lib/locale";
import { SUGESTOES, usePerfil } from "@/lib/queries";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { LoginScreen, CompletarPerfil } from "./LoginScreen";
import { PrimeirosPassos } from "./PrimeirosPassos";
import { isoParaNum, primeiroDoMes } from "@/lib/diario";
import { todayISO } from "@/lib/finance";

export function AppShell({ children }: { children: ReactNode }) {
  return <LangProvider><Gate>{children}</Gate></LangProvider>;
}

function Gate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const qc = useQueryClient();
  useEffect(() => {
    if (localStorage.getItem("cifra-tema") === "escuro") document.documentElement.classList.add("dark");
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((ev, s) => {
      if (ev !== "SIGNED_IN" && ev !== "SIGNED_OUT" && ev !== "USER_UPDATED" && ev !== "INITIAL_SESSION") return;
      setSession(s);
      if (ev === "SIGNED_OUT") qc.clear();
      if (ev === "SIGNED_IN") qc.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [qc]);

  if (session === undefined) return <div className="min-h-screen bg-brand" />;
  if (!session) return <LoginScreen />;
  return <ComPerfil session={session}>{children}</ComPerfil>;
}

function ComPerfil({ session, children }: { session: Session; children: ReactNode }) {
  const { data: perfil, isLoading, error, refetch } = usePerfil();
  const { setLang } = useLang();
  const [tentou, setTentou] = useState(false);
  useEffect(() => { if (perfil && isLang(perfil.idioma)) setLang(perfil.idioma); }, [perfil?.idioma, setLang]); // eslint-disable-line react-hooks/exhaustive-deps
  // Profile from sign-up data (e-mail sign-up saves nickname + birth date in the account).
  useEffect(() => {
    if (isLoading || perfil || error || tentou) return;
    setTentou(true);
    const md = session.user.user_metadata as { apelido?: string; data_nascimento?: string };
    if (md.apelido && md.data_nascimento)
      supabase.from("perfis").insert({ apelido: md.apelido, data_nascimento: md.data_nascimento }).then(() => refetch());
  }, [isLoading, perfil, error, tentou, session, refetch]);
  // Remember the month the person started using the app (see comecoApp): earlier months stay empty.
  useEffect(() => {
    if (!perfil || perfil.gastos_mensais?.["_comeco"]) return;
    const novo = { ...(perfil.gastos_mensais ?? {}), _comeco: isoParaNum(primeiroDoMes(todayISO())) };
    supabase.from("perfis").update({ gastos_mensais: novo }).eq("user_id", perfil.user_id).then(() => refetch());
  }, [perfil, refetch]);
  // Suggested categories, once per user.
  useEffect(() => {
    if (!perfil || perfil.categorias_iniciadas) return;
    (async () => {
      await supabase.from("categorias").insert(SUGESTOES.map((chave) => ({ chave })));
      await supabase.from("perfis").update({ categorias_iniciadas: true }).eq("user_id", perfil.user_id);
      refetch();
    })();
  }, [perfil, refetch]);

  if (isLoading) return <div className="min-h-screen bg-brand" />;
  if (!error && !perfil && tentou) return <CompletarPerfil onDone={() => refetch()} />;
  return <ComTour userId={session.user.id}>{children}</ComTour>;
}

/** Walkthrough: shown once per user on this device, and again from the menu. Each step opens the screen it explains. */
const PASSOS: { k: number; nav?: number; to?: "/" | "/calendario" | "/compromissos" | "/cartoes" | "/reservas"; icon: typeof Home }[] = [
  { k: 0, icon: Sparkles }, { k: 1, nav: 0, to: "/", icon: Home }, { k: 2, nav: 1, to: "/calendario", icon: CalendarDays },
  { k: 3, nav: 1, to: "/calendario", icon: MousePointerClick }, { k: 4, nav: 2, icon: CircleDollarSign },
  { k: 5, nav: 3, to: "/compromissos", icon: ListChecks }, { k: 7, nav: 3, to: "/cartoes", icon: CreditCard }, { k: 6, nav: 4, to: "/reservas", icon: PiggyBank },
];
function ComTour({ userId, children }: { userId: string; children: ReactNode }) {
  const chave = `cifra-tour-${userId}`;
  const [passo, setPasso] = useState<number | null>(null);
  const navigate = useNavigate();
  useEffect(() => {
    try { if (!localStorage.getItem(chave)) setPasso(0); } catch { /* storage unavailable: skip the tour */ }
    const abrir = () => setPasso(0); const diario = () => setSoDiario(true);
    window.addEventListener("cifra-tour", abrir); window.addEventListener("cifra-diario", diario);
    return () => { window.removeEventListener("cifra-tour", abrir); window.removeEventListener("cifra-diario", diario); };
  }, [chave]);
  function ir(i: number) { const p = PASSOS[i]; if (p?.to) void navigate({ to: p.to }); setPasso(i); }
  const chaveIni = `cifra-inicio-${userId}`;
  const [perguntas, setPerguntas] = useState(false); const [soDiario, setSoDiario] = useState(false);
  function fechar() {
    let jaRespondeu = true;
    try { localStorage.setItem(chave, "visto"); jaRespondeu = !!localStorage.getItem(chaveIni); } catch { /* ignore */ }
    setPasso(null); void navigate({ to: "/" });
    if (!jaRespondeu) setPerguntas(true); // starter questions, once, right after the walkthrough (finished or skipped)
  }
  function fimPerguntas() { try { localStorage.setItem(chaveIni, "ok"); } catch { /* ignore */ } setPerguntas(false); }
  const p = passo === null ? null : PASSOS[passo]!;
  const ultimo = passo === PASSOS.length - 1;
  return (
    <div className="mx-auto min-h-screen max-w-md pb-28">
      {children}
      <BottomNav destaque={p ? (p.nav ?? -1) : undefined} />
      {perguntas && <PrimeirosPassos onDone={fimPerguntas} />}
      {soDiario && !perguntas && <PrimeirosPassos soDiario onDone={() => setSoDiario(false)} />}
      {p && <div className="fixed inset-0 z-50 bg-black/55" aria-hidden onClick={(e) => e.stopPropagation()} />}
      {p && (
        // The balloon starts centred, then slides down to sit just above the menu with its arrow on the tab being explained.
        <div className="fixed inset-x-0 z-[70] px-4 transition-[bottom,transform] duration-500 ease-out"
          style={p.nav === undefined ? { bottom: "50%", transform: "translateY(50%)" } : { bottom: "calc(5.25rem + env(safe-area-inset-bottom))", transform: "translateY(0)" }}
          role="dialog" aria-modal="true" aria-labelledby="tour-t">
          <div className="relative mx-auto max-w-md">
          <div key={passo} className="relative rounded-3xl bg-card p-5 text-card-foreground shadow-2xl animate-in fade-in-0 zoom-in-95 duration-300">
            <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"><p.icon className="size-6" /></span>
            <h2 id="tour-t" className="mt-3 text-lg font-bold">{t(`tour.${p.k}t` as Key)}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t(`tour.${p.k}d` as Key)}</p>
            <div className="mt-4 flex justify-center gap-1.5">{PASSOS.map((_, i) => <span key={i} className={cn("h-1.5 rounded-full transition-all", i === passo ? "w-5 bg-primary" : "w-1.5 bg-muted-foreground/30")} />)}</div>
            <div className="mt-4 flex items-center gap-2">
              {passo! > 0 ? <Button variant="ghost" onClick={() => ir(passo! - 1)}>{t("tour.voltar")}</Button> : <Button variant="ghost" onClick={fechar}>{t("tour.pular")}</Button>}
              <Button className="ml-auto rounded-xl" onClick={() => (ultimo ? fechar() : ir(passo! + 1))}>{ultimo ? t("tour.comecar") : t("tour.proximo")}</Button>
            </div>
          </div>
          {p.nav !== undefined && (
            <span aria-hidden className="absolute -bottom-2.5 size-5 -translate-x-1/2 rotate-45 rounded-sm bg-card transition-[left] duration-500 ease-out"
              style={{ left: `calc(0.375rem + (${p.nav} + 0.5) * (100% - 0.75rem) / ${N})` }} />
          )}
          </div>
        </div>
      )}
    </div>
  );
}

const items = [
  { to: "/", k: "nav.hoje", icon: Home },
  { to: "/calendario", k: "nav.calendario", icon: CalendarDays },
  null,
  { to: "/compromissos", k: "nav.compromissos", icon: ListChecks },
  { to: "/reservas", k: "nav.reservas", icon: PiggyBank },
] as const;
const N = items.length;

function BottomNav({ destaque }: { destaque?: number | undefined }) {
  const path = useLocation({ select: (l) => l.pathname });
  const p2 = path.startsWith("/cartoes") ? "/compromissos" : path;
  const idx = items.findIndex((i) => i && (i.to === "/" ? p2 === "/" : p2.startsWith(i.to)));
  return (
    <nav className={cn("pointer-events-none fixed inset-x-0 bottom-0 px-4 pb-safe", destaque === undefined ? "z-40" : "z-[60] [&_ul]:pointer-events-none")}>
      <ul className="pointer-events-auto relative mx-auto mb-3 grid max-w-md grid-cols-5 rounded-full bg-brand p-1.5 text-brand-foreground shadow-xl shadow-black/25">
        {idx >= 0 && <span aria-hidden className="absolute inset-y-1.5 rounded-full bg-brand-foreground/15 transition-[left] duration-300 ease-out"
          style={{ left: `calc(0.375rem + ${idx} * (100% - 0.75rem) / ${N})`, width: `calc((100% - 0.75rem) / ${N})` }} />}
        {items.map((it, i) => it === null ? (
          <li key="ai" className={cn("relative z-10 flex items-center justify-center transition-opacity", destaque !== undefined && destaque !== i && "opacity-30")}>
            <button type="button" onClick={() => toast(t("soon"), { description: t("soon.desc") })} aria-label={`${t("nav.assistente")} · ${t("soon")}`}
              className="-mt-6 grid size-14 place-items-center rounded-full bg-mint text-2xl font-extrabold text-mint-foreground shadow-lg ring-4 ring-background">$</button>
          </li>
        ) : (
          <li key={it.to} className={cn("rounded-full transition", destaque !== undefined && (destaque === i ? "bg-mint/25 ring-2 ring-mint" : "opacity-30"))}>
            <Link to={it.to} activeOptions={{ exact: it.to === "/" }} data-status={it.to === "/compromissos" && path.startsWith("/cartoes") ? "active" : undefined}
              className="relative z-10 flex flex-col items-center gap-0.5 rounded-full py-2 text-[10px] font-medium opacity-60 transition data-[status=active]:opacity-100 [&[data-status=active]_svg]:text-mint">
              <it.icon className="size-5" strokeWidth={1.75} />
              <span className="max-w-full truncate px-0.5">{t(it.k)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function TopMenu() {
  const [open, setOpen] = useState(false);
  const [escuro, setEscuro] = useState(false);
  const { lang, setLang } = useLang();
  const qc = useQueryClient();
  const { data: perfil } = usePerfil();
  useEffect(() => setEscuro(document.documentElement.classList.contains("dark")), [open]);
  function tema(v: boolean) { setEscuro(v); document.documentElement.classList.toggle("dark", v); localStorage.setItem("cifra-tema", v ? "escuro" : "claro"); }
  async function idioma(l: Lang) {
    setOpen(false); setLang(l);
    if (perfil) await supabase.from("perfis").update({ idioma: l }).eq("user_id", perfil.user_id);
    qc.invalidateQueries({ queryKey: ["perfil"] });
  }
  async function sair() { await qc.cancelQueries(); qc.clear(); await supabase.auth.signOut(); }
  const row = "flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left font-medium hover:bg-muted";
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={t("menu.open")} className="grid size-10 place-items-center rounded-full bg-brand-foreground/10"><Menu className="size-5" /></button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-72">
          <SheetHeader><SheetTitle>{t("menu.title")}</SheetTitle></SheetHeader>
          <div className="space-y-1 px-2">
            <Link to="/perfil" onClick={() => setOpen(false)} className={row}><UserRound className="size-5" />{t("menu.perfil")}</Link>
            <button type="button" onClick={() => { setOpen(false); window.dispatchEvent(new Event("cifra-tour")); }} className={row}><HelpCircle className="size-5" />{t("tour.rever")}</button>
            <button type="button" onClick={() => { setOpen(false); window.dispatchEvent(new Event("cifra-diario")); }} className={row}><CalendarCheck className="size-5" />{t("d.ajustar")}</button>
            <Link to="/beneficios" onClick={() => setOpen(false)} className={row}><UtensilsCrossed className="size-5" />{t("vr.menu")}</Link>
            <p className="flex items-center gap-3 px-3 pt-3 text-sm text-muted-foreground"><Languages className="size-4" />{t("menu.idioma")}</p>
            <div className="grid grid-cols-3 gap-2 px-3 pb-2">
              {(["pt", "en", "es"] as const).map((l) => (
                <button key={l} type="button" onClick={() => idioma(l)} aria-label={t(`lang.${l}`)} aria-pressed={lang === l}
                  className={cn("rounded-xl border py-2 text-2xl", lang === l && "border-primary bg-accent")}>{FLAGS[l]}</button>
              ))}
            </div>
            <label className={row}><Moon className="size-5" /><span className="flex-1">{t("menu.tema")}</span><Switch checked={escuro} onCheckedChange={tema} /></label>
            <button type="button" onClick={sair} className={cn(row, "text-destructive")}><LogOut className="size-5" />{t("menu.sair")}</button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

export function PageHeader({ title, subtitle, action, back }: { title: string; subtitle?: string | undefined; action?: ReactNode; back?: ReactNode }) {
  return (
    <header className="bg-brand px-5 pb-8 pt-safe text-brand-foreground">
      <div className="flex items-center justify-between gap-3 pt-4">
        <div>{back}</div>
        <TopMenu />
      </div>
      <div className="flex items-end justify-between gap-3 pt-2">
        <div className="min-w-0">
          {subtitle && <p className="text-sm opacity-70 first-letter:uppercase">{subtitle}</p>}
          <h1 className="truncate text-2xl font-bold tracking-tight">{title}</h1>
        </div>
        {action}
      </div>
    </header>
  );
}

/** Two tabs inside Compromissos: fixed bills and credit cards. */
export function AbasCompromissos({ atual }: { atual: "contas" | "cartoes" }) {
  const aba = (on: boolean) => cn("flex-1 rounded-full py-1.5 text-center text-sm font-medium transition", on ? "bg-card text-foreground shadow" : "text-muted-foreground");
  return (
    <div className="flex gap-1 rounded-full bg-muted p-1">
      <Link to="/compromissos" className={aba(atual === "contas")}>{t("comp.abaContas")}</Link>
      <Link to="/cartoes" className={aba(atual === "cartoes")}>{t("comp.abaCartoes")}</Link>
    </div>
  );
}

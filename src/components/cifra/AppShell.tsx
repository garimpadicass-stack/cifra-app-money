import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { toast } from "sonner";
import { CalendarDays, Home, ListChecks, Menu, PiggyBank, LogOut, Moon, UserRound, Languages } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { LangProvider, t, useLang } from "@/lib/i18n";
import { FLAGS, isLang, type Lang } from "@/lib/locale";
import { SUGESTOES, usePerfil } from "@/lib/queries";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { LoginScreen, CompletarPerfil } from "./LoginScreen";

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
  return (
    <div className="mx-auto min-h-screen max-w-md pb-28">
      {children}
      <BottomNav />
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

function BottomNav() {
  const path = useLocation({ select: (l) => l.pathname });
  const idx = items.findIndex((i) => i && (i.to === "/" ? path === "/" : path.startsWith(i.to)));
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-safe">
      <ul className="pointer-events-auto relative mx-auto mb-3 grid max-w-md grid-cols-5 rounded-full bg-brand p-1.5 text-brand-foreground shadow-xl shadow-black/25">
        {idx >= 0 && <span aria-hidden className="absolute inset-y-1.5 rounded-full bg-brand-foreground/15 transition-[left] duration-300 ease-out"
          style={{ left: `calc(0.375rem + ${idx} * (100% - 0.75rem) / 5)`, width: "calc((100% - 0.75rem) / 5)" }} />}
        {items.map((it, i) => it === null ? (
          <li key="ai" className="relative z-10 flex items-center justify-center">
            <button type="button" onClick={() => toast(t("soon"), { description: t("soon.desc") })} aria-label={`${t("nav.assistente")} · ${t("soon")}`}
              className="-mt-6 grid size-14 place-items-center rounded-full bg-mint text-2xl font-extrabold text-mint-foreground shadow-lg ring-4 ring-background">$</button>
          </li>
        ) : (
          <li key={it.to}>
            <Link to={it.to} activeOptions={{ exact: it.to === "/" }}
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

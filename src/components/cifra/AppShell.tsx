import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { CalendarDays, Home, ListChecks, UserRound } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { LoginScreen } from "./LoginScreen";

export function AppShell({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const qc = useQueryClient();
  useEffect(() => {
    if (localStorage.getItem("cifra-tema") === "escuro") document.documentElement.classList.add("dark");
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((ev, s) => {
      setSession(s);
      if (ev === "SIGNED_OUT") qc.clear();
      if (ev === "SIGNED_IN") qc.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [qc]);

  if (session === undefined) return <div className="min-h-screen bg-brand" />;
  if (!session) return <LoginScreen />;
  return (
    <div className="mx-auto min-h-screen max-w-md pb-28">
      {children}
      <BottomNav />
    </div>
  );
}

const items = [
  { to: "/", label: "Hoje", icon: Home },
  { to: "/calendario", label: "Calendário", icon: CalendarDays },
  { to: "/compromissos", label: "Compromissos", icon: ListChecks },
  { to: "/conta", label: "Conta", icon: UserRound },
] as const;

function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 bg-brand pb-safe text-brand-foreground">
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {items.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <Link to={to} activeOptions={{ exact: to === "/" }}
              className="flex flex-col items-center gap-1 py-3 text-[11px] font-medium opacity-60 transition data-[status=active]:opacity-100 [&[data-status=active]_svg]:text-mint">
              <Icon className="size-5" strokeWidth={1.75} />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="bg-brand px-5 pb-8 pt-safe text-brand-foreground">
      <div className="flex items-end justify-between gap-3 pt-6">
        <div>
          {subtitle && <p className="text-sm capitalize opacity-70">{subtitle}</p>}
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        </div>
        {action}
      </div>
    </header>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronRight, LogOut, Moon, Wallet } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/cifra/AppShell";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/conta")({
  head: () => ({ meta: [{ title: "Conta · Cifra App" }, { name: "description", content: "Preferências e saída da conta." }, { property: "og:title", content: "Conta · Cifra App" }, { property: "og:description", content: "Preferências da conta." }] }),
  component: Conta,
});

function Conta() {
  const [email, setEmail] = useState(""); const [escuro, setEscuro] = useState(false); const qc = useQueryClient();
  useEffect(() => { supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? "")); setEscuro(document.documentElement.classList.contains("dark")); }, []);
  function tema(v: boolean) { setEscuro(v); document.documentElement.classList.toggle("dark", v); localStorage.setItem("cifra-tema", v ? "escuro" : "claro"); }
  async function sair() { await qc.cancelQueries(); qc.clear(); await supabase.auth.signOut(); }
  return (
    <>
      <PageHeader title="Conta" subtitle={email} />
      <div className="-mt-5 space-y-4 px-4">
        <section className="card-soft divide-y px-4">
          <Link to="/entradas" className="flex items-center gap-3 py-4"><Wallet className="size-5 text-primary" strokeWidth={1.75} /><span className="flex-1 font-medium">Entradas</span><ChevronRight className="size-4 text-muted-foreground" /></Link>
          <label className="flex items-center gap-3 py-4"><Moon className="size-5 text-primary" strokeWidth={1.75} /><span className="flex-1 font-medium">Tema escuro</span><Switch checked={escuro} onCheckedChange={tema} /></label>
        </section>
        <Button variant="outline" className="h-12 w-full rounded-xl text-destructive" onClick={sair}><LogOut />Sair</Button>
      </div>
    </>
  );
}

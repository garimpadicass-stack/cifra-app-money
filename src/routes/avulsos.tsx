import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { PageHeader } from "@/components/cifra/AppShell";
import { F } from "@/components/cifra/CompromissoForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase";
import { useAvulsos, useRefresh } from "@/lib/queries";
import { formatBRL, formatDate, todayISO } from "@/lib/finance";
import { t } from "@/lib/i18n";

export const Route = createFileRoute("/avulsos")({
  head: () => ({ meta: [{ title: "Avulsos · Cifra App" }, { name: "description", content: "Pagamentos avulsos fora dos compromissos." }, { property: "og:title", content: "Avulsos · Cifra App" }, { property: "og:description", content: "Pagamentos avulsos." }] }),
  component: Avulsos,
});

function Avulsos() {
  const { data = [] } = useAvulsos(); const refresh = useRefresh();
  const [f, setF] = useState({ descricao: "", valor: "", data: todayISO() });
  const mes = todayISO().slice(0, 7);
  const total = data.filter((a) => a.data.startsWith(mes)).reduce((s, a) => s + Number(a.valor), 0);
  async function add(e: React.FormEvent) {
    e.preventDefault(); const valor = Number(f.valor.replace(",", "."));
    if (!(valor > 0)) return void toast.error(t("common.valorInvalido"));
    const { error } = await supabase.from("avulsos").insert({ descricao: f.descricao, valor, data: f.data });
    if (error) return void toast.error(error.message);
    toast.success(t("common.salvo")); setF({ descricao: "", valor: "", data: todayISO() }); refresh();
  }
  async function del(id: string) { const { error } = await supabase.from("avulsos").delete().eq("id", id); if (error) toast.error(error.message); else refresh(); }
  return (
    <>
      <PageHeader title={t("avulso.title")} subtitle={`${t("avulso.totalMes")}: − ${formatBRL(total)}`} />
      <div className="-mt-5 space-y-4 px-4">
        <form onSubmit={add} className="card-soft space-y-3 p-4">
          <F l={t("common.descricao")} id="d"><Input id="d" required value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} placeholder={t("avulso.ex")} /></F>
          <div className="grid grid-cols-2 gap-3">
            <F l={t("common.valor")} id="v"><Input id="v" inputMode="decimal" required value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} placeholder="0,00" /></F>
            <F l={t("common.data")} id="dt"><Input id="dt" type="date" required value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} /></F>
          </div>
          <Button type="submit" className="h-11 w-full rounded-xl">{t("avulso.novo")}</Button>
        </form>
        <section className="card-soft divide-y px-4">
          {!data.length && <p className="py-6 text-center text-sm text-muted-foreground">{t("avulso.nenhum")}</p>}
          {data.map((a) => (
            <div key={a.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1"><p className="truncate font-medium">{a.descricao}</p><p className="text-xs text-muted-foreground">{formatDate(a.data)}</p></div>
              <span className="font-semibold tabular-nums text-expense">− {formatBRL(a.valor)}</span>
              <Button size="icon" variant="ghost" aria-label={t("common.excluir")} onClick={() => del(a.id)}><Trash2 className="size-4" /></Button>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}

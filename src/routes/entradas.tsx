import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Repeat, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/cifra/AppShell";
import { F } from "@/components/cifra/CompromissoForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/lib/supabase";
import { useEntradas, useRefresh } from "@/lib/queries";
import { formatBRL, formatDate, todayISO } from "@/lib/finance";

export const Route = createFileRoute("/entradas")({
  head: () => ({ meta: [{ title: "Entradas · Cifra App" }, { name: "description", content: "Cadastre suas entradas de dinheiro." }, { property: "og:title", content: "Entradas · Cifra App" }, { property: "og:description", content: "Cadastre suas entradas de dinheiro." }] }),
  component: Entradas,
});

function Entradas() {
  const { data = [] } = useEntradas(); const refresh = useRefresh();
  const [f, setF] = useState({ descricao: "", valor: "", data: todayISO(), recorrente: false });
  async function add(e: React.FormEvent) {
    e.preventDefault(); const valor = Number(f.valor.replace(",", "."));
    if (!(valor > 0)) return void toast.error("Informe um valor válido.");
    const { error } = await supabase.from("entradas").insert({ descricao: f.descricao, valor, data_recebimento: f.data, recorrente: f.recorrente });
    if (error) return void toast.error(error.message);
    toast.success("Entrada cadastrada"); setF({ descricao: "", valor: "", data: todayISO(), recorrente: false }); refresh();
  }
  async function del(id: string) { const { error } = await supabase.from("entradas").delete().eq("id", id); if (error) toast.error(error.message); else refresh(); }
  return (
    <>
      <PageHeader title="Entradas" subtitle="Dinheiro que entra" />
      <div className="-mt-5 space-y-4 px-4">
        <form onSubmit={add} className="card-soft space-y-3 p-4">
          <F l="Descrição" id="d"><Input id="d" required value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} placeholder="Ex.: Salário" /></F>
          <div className="grid grid-cols-2 gap-3">
            <F l="Valor (R$)" id="v"><Input id="v" inputMode="decimal" required value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} placeholder="0,00" /></F>
            <F l="Recebimento" id="dt"><Input id="dt" type="date" required value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} /></F>
          </div>
          <label className="flex items-center justify-between text-sm font-medium">Repete todo mês<Switch checked={f.recorrente} onCheckedChange={(v) => setF({ ...f, recorrente: v })} /></label>
          <Button type="submit" className="h-11 w-full rounded-xl">Adicionar entrada</Button>
        </form>
        <section className="card-soft divide-y px-4">
          {!data.length && <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma entrada cadastrada.</p>}
          {data.map((e) => (
            <div key={e.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1"><p className="truncate font-medium">{e.descricao}</p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground">{formatDate(e.data_recebimento)}{e.recorrente && <><Repeat className="size-3" />todo mês</>}</p></div>
              <span className="font-semibold tabular-nums text-income">+ {formatBRL(e.valor)}</span>
              <Button size="icon" variant="ghost" aria-label="Excluir" onClick={() => del(e.id)}><Trash2 className="size-4" /></Button>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}

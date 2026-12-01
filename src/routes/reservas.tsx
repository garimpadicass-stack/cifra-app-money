import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/cifra/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/lib/supabase";
import { useEntradas, useRefresh, useReservas } from "@/lib/queries";
import { formatBRL } from "@/lib/finance";
import { rendaMedia, sugestaoReserva } from "@/lib/rules";
import { t } from "@/lib/i18n";

export const Route = createFileRoute("/reservas")({
  head: () => ({ meta: [{ title: "Reservas · Cifra App" }, { name: "description", content: "Suas reservas com meta e sugestão mensal." }, { property: "og:title", content: "Reservas · Cifra App" }, { property: "og:description", content: "Reservas com meta." }] }),
  component: Reservas,
});

function Reservas() {
  const { data = [] } = useReservas(); const { data: entradas = [] } = useEntradas(); const refresh = useRefresh();
  const [nome, setNome] = useState(""); const [meta, setMeta] = useState("");
  const [mov, setMov] = useState<Record<string, string>>({});
  const d = new Date(); const renda = rendaMedia(entradas, d.getFullYear(), d.getMonth());
  const num = (s: string) => Number(s.replace(",", "."));
  async function criar(e: React.FormEvent) {
    e.preventDefault(); if (!(num(meta) >= 0)) return void toast.error(t("common.valorInvalido"));
    const { error } = await supabase.from("reservas").insert({ nome, meta: num(meta) });
    if (error) return void toast.error(error.message);
    toast.success(t("res.salva")); setNome(""); setMeta(""); refresh();
  }
  async function upd(id: string, patch: Record<string, number>) { const { error } = await supabase.from("reservas").update(patch).eq("id", id); if (error) toast.error(error.message); else refresh(); }
  return (
    <>
      <PageHeader title={t("res.title")} subtitle={t("res.sub")} />
      <div className="-mt-5 space-y-4 px-4">
        <form onSubmit={criar} className="card-soft space-y-3 p-4">
          <Input required value={nome} onChange={(e) => setNome(e.target.value)} placeholder={t("res.nomeEx")} aria-label={t("common.nome")} />
          <Input inputMode="decimal" required value={meta} onChange={(e) => setMeta(e.target.value)} placeholder={t("res.meta")} aria-label={t("res.meta")} />
          <Button type="submit" className="h-11 w-full rounded-xl">{t("res.nova")}</Button>
        </form>
        {!data.length && <p className="card-soft p-6 text-center text-sm text-muted-foreground">{t("res.nenhuma")}</p>}
        {data.map((r) => {
          const sug = sugestaoReserva(renda, Number(r.meta), Number(r.guardado));
          const v = num(mov[r.id] ?? "");
          return (
            <section key={r.id} className="card-soft space-y-3 p-4">
              <div className="flex justify-between"><h2 className="font-semibold">{r.nome}</h2><span className="text-sm tabular-nums">{t("res.de", { g: formatBRL(r.guardado), m: formatBRL(r.meta) })}</span></div>
              <Progress value={r.meta > 0 ? Math.min(100, (r.guardado / r.meta) * 100) : 0} className="h-2" />
              <p className="text-sm text-muted-foreground">{Number(r.guardado) >= Number(r.meta) ? t("res.atingida") : t("res.sugestaoDesc", { v: formatBRL(r.sugestao_mensal ?? sug) })}</p>
              <div className="flex gap-2">
                <Input inputMode="decimal" value={mov[r.id] ?? ""} onChange={(e) => setMov({ ...mov, [r.id]: e.target.value })} placeholder="0,00" aria-label={t("common.valor")} />
                <Button disabled={!(v > 0)} onClick={() => { upd(r.id, { guardado: Number(r.guardado) + v }); setMov({ ...mov, [r.id]: "" }); }}>+ {t("res.guardar")}</Button>
                <Button variant="outline" disabled={!(v > 0)} onClick={() => { upd(r.id, { guardado: Number(r.guardado) - v }); setMov({ ...mov, [r.id]: "" }); }}>− {t("res.retirar")}</Button>
              </div>
              <Button variant="ghost" size="sm" disabled={!(v > 0)} onClick={() => upd(r.id, { sugestao_mensal: v })}>{t("res.sugestaoEdit")}</Button>
            </section>
          );
        })}
      </div>
    </>
  );
}

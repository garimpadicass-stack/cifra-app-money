import { createFileRoute } from "@tanstack/react-router";
import { MoneyInput } from "@/components/cifra/MoneyInput";
import { lerValor, paraValor } from "@/lib/valor";
import { useState } from "react";
import { toast } from "sonner";
import { LifeBuoy, PiggyBank, Plus } from "lucide-react";
import { PageHeader } from "@/components/cifra/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/lib/supabase";
import { useCompromissos, useEntradas, useParcelas, usePerfil, useRefresh, useReservas } from "@/lib/queries";
import { totalMensal } from "@/lib/diario";
import { cn } from "@/lib/utils";
import type { Reserva } from "@/lib/finance";
import { formatBRL } from "@/lib/finance";
import { rendaMedia, sugestaoReserva } from "@/lib/rules";
import { t } from "@/lib/i18n";

export const Route = createFileRoute("/reservas")({
  head: () => ({ meta: [{ title: "Reservas · Cifra App" }, { name: "description", content: "Suas reservas com meta e sugestão mensal." }, { property: "og:title", content: "Reservas · Cifra App" }, { property: "og:description", content: "Reservas com meta." }] }),
  component: Reservas,
});

function Reservas() {
  const { data = [] } = useReservas(); const { data: entradas = [] } = useEntradas(); const refresh = useRefresh();
  const [nome, setNome] = useState(""); const [meta, setMeta] = useState(""); const [aberto, setAberto] = useState(false);
  const [mov, setMov] = useState<Record<string, string>>({});
  const d = new Date(); const renda = rendaMedia(entradas, d.getFullYear(), d.getMonth());
  const num = (s: string) => lerValor(s);
  const { data: comps = [] } = useCompromissos(); const { data: parcelas = [] } = useParcelas(); const { data: perfil } = usePerfil();
  // Cost of living = fixed bills of next month + the daily budget for a month. Emergency fund goal = 6 (or 7) times that.
  const prox = new Date(d.getFullYear(), d.getMonth() + 1, 1); const proxStr = `${prox.getFullYear()}-${String(prox.getMonth() + 1).padStart(2, "0")}`;
  const ativos = new Set(comps.filter((c) => !c.encerrado).map((c) => c.id));
  const fixos = parcelas.filter((p) => ativos.has(p.compromisso_id) && p.vencimento.startsWith(proxStr)).reduce((s2, p) => s2 + Number(p.valor), 0);
  const custo = Math.round((fixos + totalMensal(perfil?.gastos_mensais)) * 100) / 100;
  const emerg = data.find((r) => /emerg/i.test(r.nome));
  const outras = data.filter((r) => r !== emerg);
  async function criar(e: React.FormEvent) {
    e.preventDefault(); if (!(num(meta) >= 0)) return void toast.error(t("common.valorInvalido"));
    const { error } = await supabase.from("reservas").insert({ nome, meta: num(meta) });
    if (error) return void toast.error(error.message);
    toast.success(t("res.salva")); setNome(""); setMeta(""); setAberto(false); refresh();
  }
  async function upd(id: string, patch: Record<string, number>) { const { error } = await supabase.from("reservas").update(patch).eq("id", id); if (error) toast.error(error.message); else refresh(); }
  return (
    <>
      <PageHeader title={t("res.title")} subtitle={t("res.sub")} />
      <div className="-mt-5 space-y-4 px-4">
        <Emergencia r={emerg} custo={custo} fixos={fixos} diario={totalMensal(perfil?.gastos_mensais)} onUpd={upd} />
        <p className="px-1 text-xs text-muted-foreground">{t(emerg && Number(emerg.guardado) >= Number(emerg.meta) && Number(emerg.meta) > 0 ? "res.outrasOk" : "res.prioridade")}</p>
        <section className="card-soft p-4">
          {!aberto ? (
            <button type="button" onClick={() => setAberto(true)} className="flex w-full flex-col items-center gap-2 py-3">
              <span className="relative flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary"><PiggyBank className="size-9" /><span className="absolute -right-0.5 -top-0.5 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-card"><Plus className="size-4" strokeWidth={3} /></span></span>
              <span className="flex items-center gap-1.5 font-semibold"><Plus className="size-4" />{t("res.criarOutra")}</span>
            </button>
          ) : (
            <form onSubmit={criar} className="space-y-3">
              <div className="flex items-center gap-2 font-semibold"><PiggyBank className="size-5 text-primary" />{t("res.criar")}</div>
              <Input autoFocus required value={nome} onChange={(e) => setNome(e.target.value)} placeholder={t("res.outraEx")} aria-label={t("common.nome")} />
              <MoneyInput required value={meta} onChange={(e) => setMeta(e.target.value)} placeholder={t("res.meta")} aria-label={t("res.meta")} />
              <div className="flex gap-2">
                <Button type="button" variant="outline" className="h-11 flex-1 rounded-xl" onClick={() => { setAberto(false); setNome(""); setMeta(""); }}>{t("x.fechar")}</Button>
                <Button type="submit" className="h-11 flex-1 rounded-xl">{t("res.criar")}</Button>
              </div>
            </form>
          )}
        </section>
        {outras.map((r) => {
          const sug = sugestaoReserva(renda, Number(r.meta), Number(r.guardado));
          const v = num(mov[r.id] ?? "");
          return (
            <section key={r.id} className="card-soft space-y-3 p-4">
              <div className="flex justify-between"><h2 className="font-semibold">{r.nome}</h2><span className="text-sm tabular-nums">{t("res.de", { g: formatBRL(r.guardado), m: formatBRL(r.meta) })}</span></div>
              <Progress value={r.meta > 0 ? Math.min(100, (r.guardado / r.meta) * 100) : 0} className="h-2" />
              <p className="text-sm text-muted-foreground">{Number(r.guardado) >= Number(r.meta) ? t("res.atingida") : t("res.sugestaoDesc", { v: formatBRL(r.sugestao_mensal ?? sug) })}</p>
              <div className="flex gap-2">
                <MoneyInput value={mov[r.id] ?? ""} onChange={(e) => setMov({ ...mov, [r.id]: e.target.value })} placeholder="0,00" aria-label={t("common.valor")} />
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

/** Emergency fund: always first, never optional. Suggests a goal of 6 or 7 months of the person's cost of living. */
function Emergencia({ r, custo, fixos, diario, onUpd }: { r: Reserva | undefined; custo: number; fixos: number; diario: number; onUpd: (id: string, p: Record<string, number>) => Promise<void> }) {
  const refresh = useRefresh(); const [meses, setMeses] = useState(6);
  const sugestao = Math.round(custo * meses * 100) / 100;
  const [meta, setMeta] = useState(""); const [tenho, setTenho] = useState(""); const [mov, setMov] = useState(""); const [editMeta, setEditMeta] = useState(false);
  async function criar() {
    const m = meta.trim() ? lerValor(meta) : sugestao, g = tenho.trim() ? lerValor(tenho) : 0;
    if (!(m >= 0) || !(g >= 0)) return void toast.error(t("common.valorInvalido"));
    const { error } = await supabase.from("reservas").insert({ nome: t("h.emerg"), meta: m, guardado: g });
    if (error) return void toast.error(error.message); toast.success(t("res.salva")); refresh();
  }
  const escolha = (
    <div className="flex items-center gap-2 text-xs">
      <span className="text-muted-foreground">{t("res.mesesDe")}</span>
      {[6, 7].map((n) => <button key={n} type="button" onClick={() => setMeses(n)} className={cn("rounded-full border px-2.5 py-0.5", meses === n && "border-primary bg-accent font-semibold")}>{n}x</button>)}
    </div>
  );
  const base = <p className="text-xs text-muted-foreground">{t("res.custoVida", { v: formatBRL(custo), f: formatBRL(fixos), d: formatBRL(diario) })}</p>;
  if (!r) return (
    <section className="card-soft space-y-3 border-2 border-primary/40 p-4">
      <div className="flex items-center gap-2"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><LifeBuoy className="size-5" /></span>
        <div><p className="font-bold">{t("h.emerg")}</p><p className="text-xs text-muted-foreground">{t("res.emergD")}</p></div></div>
      {base}{escolha}
      {custo > 0 && <p className="rounded-xl bg-primary/10 px-3 py-2 text-sm">{t("res.sugerida")}: <span className="font-bold tabular-nums">{formatBRL(sugestao)}</span></p>}
      <label className="block space-y-1 text-sm">{t("res.metaAjuste")}<MoneyInput value={meta} onChange={(e) => setMeta(e.target.value)} placeholder={paraValor(sugestao)} /></label>
      <label className="block space-y-1 text-sm">{t("res.jaTenho")}<MoneyInput value={tenho} onChange={(e) => setTenho(e.target.value)} /></label>
      <Button className="h-11 w-full rounded-xl" onClick={criar}>{t("res.comecarEmerg")}</Button>
    </section>
  );
  const v = lerValor(mov);
  const falta = Math.max(0, Number(r.meta) - Number(r.guardado));
  return (
    <section className="card-soft space-y-3 border-2 border-primary/40 p-4">
      <div className="flex items-center gap-2"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><LifeBuoy className="size-5" /></span>
        <div className="flex-1"><p className="font-bold">{r.nome}</p><p className="text-xs text-muted-foreground">{t("res.de", { g: formatBRL(r.guardado), m: formatBRL(r.meta) })}</p></div></div>
      <Progress value={r.meta > 0 ? Math.min(100, (r.guardado / r.meta) * 100) : 0} className="h-2.5" />
      <p className="text-sm">{falta > 0 ? t("res.faltam", { v: formatBRL(falta) }) : t("res.atingida")}{custo > 0 && ` · ${t("res.cobre", { n: (Number(r.guardado) / custo).toFixed(1).replace(".", ",") })}`}</p>
      <div className="flex gap-2">
        <MoneyInput value={mov} onChange={(e) => setMov(e.target.value)} aria-label={t("common.valor")} />
        <Button disabled={!(v > 0)} onClick={() => { void onUpd(r.id, { guardado: Number(r.guardado) + v }); setMov(""); }}>+ {t("res.guardar")}</Button>
        <Button variant="outline" disabled={!(v > 0)} onClick={() => { void onUpd(r.id, { guardado: Number(r.guardado) - v }); setMov(""); }}>− {t("res.retirar")}</Button>
      </div>
      {!editMeta ? <button type="button" className="text-xs font-medium text-primary" onClick={() => { setEditMeta(true); setMeta(paraValor(sugestao)); }}>{t("res.ajustarMeta")}</button> : (
        <div className="space-y-2 rounded-xl border p-3">
          {base}{escolha}
          <div className="flex gap-2"><MoneyInput value={meta} onChange={(e) => setMeta(e.target.value)} />
            <Button size="sm" className="h-10" onClick={() => { const m = lerValor(meta); if (!(m >= 0)) return; void onUpd(r.id, { meta: m }); setEditMeta(false); }}>{t("common.salvar")}</Button></div>
          <button type="button" className="text-xs text-primary" onClick={() => setMeta(paraValor(sugestao))}>{t("res.usarSugestao", { v: formatBRL(sugestao) })}</button>
        </div>
      )}
    </section>
  );
}

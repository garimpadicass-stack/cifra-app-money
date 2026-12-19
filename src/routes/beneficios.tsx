import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, UtensilsCrossed } from "lucide-react";
import { PageHeader } from "@/components/cifra/AppShell";
import { MoneyInput } from "@/components/cifra/MoneyInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase";
import { useCategorias, useGastos, usePerfil, useRefresh } from "@/lib/queries";
import { beneficiosDe, extrato, saldoBeneficio, type Beneficio } from "@/lib/beneficio";
import { formatBRL, formatDate, todayISO } from "@/lib/finance";
import { lancarBeneficio, salvarBeneficio } from "@/lib/acoes";
import { lerValor, paraValor } from "@/lib/valor";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/beneficios")({
  head: () => ({ meta: [{ title: "VR e VA · Cifra App" }, { name: "description", content: "Saldo do vale-refeição e vale-alimentação." }, { property: "og:title", content: "VR e VA · Cifra App" }, { property: "og:description", content: "Saldo do VR e VA." }] }),
  component: Beneficios,
});

function Beneficios() {
  const { data: perfil } = usePerfil(); const { data: cats = [] } = useCategorias();
  const [form, setForm] = useState<Partial<Beneficio> | null>(null);
  const bs = beneficiosDe(cats, perfil?.gastos_mensais);
  return (
    <>
      <PageHeader title={t("vr.title")} subtitle={t("vr.sub")} action={<Button onClick={() => setForm({})} className="rounded-full bg-mint text-mint-foreground hover:bg-mint/90"><Plus />{t("vr.novo")}</Button>} />
      <div className="-mt-5 space-y-4 px-4">
        <p className="card-soft p-3 text-xs text-muted-foreground">{t("vr.info")}</p>
        {form && <BenForm inicial={form} onClose={() => setForm(null)} />}
        {!bs.length && !form && (
          <button type="button" onClick={() => setForm({})} className="card-soft flex w-full flex-col items-center gap-2 p-6 text-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-amber-500/15 text-amber-600"><UtensilsCrossed className="size-7" /></span>
            <span className="font-semibold">{t("vr.vazio")}</span>
          </button>
        )}
        {bs.map((b) => <BenCard key={b.id} b={b} onEditar={() => setForm(b)} />)}
      </div>
    </>
  );
}

function BenForm({ inicial, onClose }: { inicial: Partial<Beneficio>; onClose: () => void }) {
  const { data: perfil } = usePerfil(); const refresh = useRefresh(); const [busy, setBusy] = useState(false);
  const [tipo, bandeira0] = (inicial.nome ?? "VR · ").split(" · ");
  const [f, setF] = useState({ tipo: tipo === "VA" ? "VA" : "VR", bandeira: bandeira0 ?? "", valor: inicial.valor ? paraValor(inicial.valor) : "", dia: String(inicial.dia ?? 27) });
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); const v = f.valor.trim() ? lerValor(f.valor) : 0, d = parseInt(f.dia);
    if (!perfil || !(v >= 0) || !(d >= 1 && d <= 31)) return void toast.error(t("comp.confira"));
    setBusy(true);
    try { await salvarBeneficio(perfil, { ...(inicial.id ? { id: inicial.id } : {}), nome: f.bandeira.trim() ? `${f.tipo} · ${f.bandeira.trim()}` : f.tipo, valor: v, dia: d }); toast.success(t("common.salvo")); refresh(); onClose(); }
    catch (err) { toast.error((err as Error).message); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={salvar} className="card-soft space-y-3 p-4">
      <div className="grid grid-cols-2 gap-2">
        {(["VR", "VA"] as const).map((x) => <button key={x} type="button" onClick={() => setF({ ...f, tipo: x })} className={cn("rounded-xl border py-2 text-sm", f.tipo === x && "border-primary bg-accent font-semibold")}>{t(x === "VR" ? "vr.vr" : "vr.va")}</button>)}
      </div>
      <label className="block space-y-1 text-sm">{t("vr.bandeira")}<Input value={f.bandeira} onChange={(e) => setF({ ...f, bandeira: e.target.value })} placeholder={t("vr.bandeiraEx")} /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1 text-sm">{t("vr.valorMes")}<MoneyInput value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} /></label>
        <label className="block space-y-1 text-sm">{t("vr.dia")}<Input type="number" min={1} max={31} value={f.dia} onChange={(e) => setF({ ...f, dia: e.target.value })} /></label>
      </div>
      <div className="flex gap-2"><Button type="submit" disabled={busy} className="flex-1 rounded-xl">{t("common.salvar")}</Button><Button type="button" variant="ghost" onClick={onClose}>{t("common.cancelar")}</Button></div>
    </form>
  );
}

function BenCard({ b, onEditar }: { b: Beneficio; onEditar: () => void }) {
  const { data: gastos = [] } = useGastos(); const refresh = useRefresh(); const hoje = todayISO();
  const [lanc, setLanc] = useState<"S" | "E" | null>(null); const [n, setN] = useState({ desc: "", valor: "", data: hoje }); const [busy, setBusy] = useState(false); const [apagar, setApagar] = useState(false);
  const ex = extrato(b, gastos, hoje); const saldo = saldoBeneficio(ex);
  async function rodar(f: () => Promise<void>) { setBusy(true); try { await f(); refresh(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } }
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); const v = lerValor(n.valor); if (!lanc || !(v > 0)) return void toast.error(t("common.valorInvalido"));
    await rodar(async () => { await lancarBeneficio(b.id, lanc, n.desc.trim() || t(lanc === "S" ? "vr.gasto" : "vr.credito"), v, n.data); setLanc(null); setN({ desc: "", valor: "", data: hoje }); });
  }
  return (
    <section className="space-y-3">
      <div className="rounded-3xl bg-gradient-to-br from-amber-500 to-orange-600 p-5 text-white shadow-lg">
        <div className="flex items-start justify-between">
          <div><p className="text-xs opacity-80">{b.nome.startsWith("VA") ? t("vr.va") : t("vr.vr")}</p><p className="text-lg font-bold">{b.nome}</p></div>
          <div className="flex gap-1">
            <button type="button" onClick={onEditar} aria-label={t("common.editar")} className="grid size-8 place-items-center rounded-full bg-white/15"><Pencil className="size-4" /></button>
            <button type="button" onClick={() => setApagar(!apagar)} aria-label={t("common.excluir")} className="grid size-8 place-items-center rounded-full bg-white/15"><Trash2 className="size-4" /></button>
          </div>
        </div>
        <p className="mt-4 text-xs opacity-80">{t("vr.saldo")}</p>
        <p className="text-2xl font-bold tabular-nums">{saldo < 0 ? "− " : ""}{formatBRL(Math.abs(saldo))}</p>
        {b.valor > 0 && <p className="mt-1 text-[11px] opacity-90">{t("vr.cai", { v: formatBRL(b.valor), d: b.dia })}</p>}
      </div>
      {apagar && <div className="card-soft space-y-2 border border-destructive/40 p-3 text-sm"><p>{t("vr.excluirConfirm")}</p>
        <div className="flex gap-2"><Button size="sm" variant="destructive" disabled={busy} onClick={() => rodar(async () => {
          const a = await supabase.from("gastos_diarios").delete().eq("categoria_id", b.id); if (a.error) throw a.error;
          const c = await supabase.from("categorias").delete().eq("id", b.id); if (c.error) throw c.error; })}>{t("common.excluir")}</Button>
          <Button size="sm" variant="ghost" onClick={() => setApagar(false)}>{t("common.cancelar")}</Button></div></div>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="rounded-xl" onClick={() => setLanc("S")}><ArrowDown />{t("vr.registrarGasto")}</Button>
        <Button variant="outline" className="rounded-xl" onClick={() => setLanc("E")}><ArrowUp />{t("vr.registrarCredito")}</Button>
      </div>
      {lanc && <form onSubmit={salvar} className="card-soft space-y-2 p-4">
        <p className="font-semibold">{t(lanc === "S" ? "vr.registrarGasto" : "vr.registrarCredito")}</p>
        <Input autoFocus placeholder={t(lanc === "S" ? "vr.gastoEx" : "vr.credito")} value={n.desc} onChange={(e) => setN({ ...n, desc: e.target.value })} />
        <div className="flex gap-2"><MoneyInput value={n.valor} onChange={(e) => setN({ ...n, valor: e.target.value })} /><Input type="date" value={n.data} onChange={(e) => setN({ ...n, data: e.target.value })} /></div>
        <div className="flex gap-2"><Button type="submit" disabled={busy} className="flex-1 rounded-xl">{t("common.salvar")}</Button><Button type="button" variant="ghost" onClick={() => setLanc(null)}>{t("common.cancelar")}</Button></div>
      </form>}
      <div className="card-soft divide-y px-4">
        {!ex.length && <p className="py-4 text-center text-sm text-muted-foreground">{t("vr.semMov")}</p>}
        {ex.slice(0, 30).map((m) => (
          <div key={m.id} className="flex items-center gap-2 py-2.5 text-sm">
            <span className="min-w-0 flex-1"><span className="block truncate">{m.descricao}</span><span className="text-xs text-muted-foreground">{formatDate(m.data)}</span></span>
            <span className={cn("tabular-nums font-semibold", m.tipo === "E" ? "text-income" : "text-expense")}>{m.tipo === "E" ? "+" : "−"} {formatBRL(m.valor)}</span>
            {!m.automatico && <button type="button" aria-label={t("common.excluir")} disabled={busy} onClick={() => rodar(async () => { const r = await supabase.from("gastos_diarios").delete().eq("id", m.id); if (r.error) throw r.error; })} className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"><Trash2 className="size-3.5" /></button>}
          </div>
        ))}
      </div>
    </section>
  );
}

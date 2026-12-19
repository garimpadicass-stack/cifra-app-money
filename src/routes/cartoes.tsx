import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Check, CreditCard, Pencil, Plus, Trash2 } from "lucide-react";
import { AbasCompromissos, PageHeader } from "@/components/cifra/AppShell";
import { MoneyInput } from "@/components/cifra/MoneyInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/lib/supabase";
import { useAvulsos, useCategorias, useConfirmacoes, usePerfil, useRefresh } from "@/lib/queries";
import { cartoesDe, faturas, limiteUsado, type Cartao, type Fatura } from "@/lib/cartao";
import { excluirCartao, registrar, salvarCartao } from "@/lib/acoes";
import { formatBRL, formatDate, todayISO } from "@/lib/finance";
import { lerValor, paraValor } from "@/lib/valor";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/cartoes")({
  head: () => ({ meta: [{ title: "Cartões · Cifra App" }, { name: "description", content: "Seus cartões de crédito, limite e faturas." }, { property: "og:title", content: "Cartões · Cifra App" }, { property: "og:description", content: "Cartões de crédito e faturas." }] }),
  component: Cartoes,
});

function Cartoes() {
  const { data: perfil } = usePerfil(); const { data: cats = [] } = useCategorias(); const { data: avulsos = [] } = useAvulsos(); const { data: confs = [] } = useConfirmacoes();
  const [form, setForm] = useState<Partial<Cartao> | null>(null);
  const cartoes = cartoesDe(cats, perfil?.gastos_mensais);
  const fs = faturas(cartoes, avulsos, confs);
  return (
    <>
      <PageHeader title={t("nav.compromissos")} subtitle={t("cart.sub")} action={
        <Button onClick={() => setForm({})} className="rounded-full bg-mint text-mint-foreground hover:bg-mint/90"><Plus />{t("cart.novo")}</Button>} />
      <div className="-mt-5 space-y-4 px-4">
        <AbasCompromissos atual="cartoes" />
        {form && <CartaoForm inicial={form} onClose={() => setForm(null)} />}
        {!cartoes.length && !form && (
          <button type="button" onClick={() => setForm({})} className="card-soft flex w-full flex-col items-center gap-2 p-6 text-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-violet-500/15 text-violet-600"><CreditCard className="size-7" /></span>
            <span className="font-semibold">{t("cart.vazio")}</span><span className="text-xs text-muted-foreground">{t("cart.vazioD")}</span>
          </button>
        )}
        {cartoes.map((c) => <CartaoCard key={c.id} c={c} fs={fs.filter((f) => f.cartao.id === c.id)} onEditar={() => setForm(c)} />)}
      </div>
    </>
  );
}

function CartaoForm({ inicial, onClose }: { inicial: Partial<Cartao>; onClose: () => void }) {
  const { data: perfil } = usePerfil(); const refresh = useRefresh(); const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ nome: inicial.nome ?? "", limite: inicial.limite ? paraValor(inicial.limite) : "", fechamento: String(inicial.fechamento ?? 1), vencimento: String(inicial.vencimento ?? 10) });
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); const lim = lerValor(f.limite), fe = parseInt(f.fechamento), ve = parseInt(f.vencimento);
    if (!perfil || !f.nome.trim() || !(lim >= 0) || !(fe >= 1 && fe <= 31) || !(ve >= 1 && ve <= 31)) return void toast.error(t("comp.confira"));
    setBusy(true);
    try { await salvarCartao(perfil, { ...(inicial.id ? { id: inicial.id } : {}), nome: f.nome.trim(), limite: lim, fechamento: fe, vencimento: ve }); toast.success(t("common.salvo")); refresh(); onClose(); }
    catch (err) { toast.error((err as Error).message); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={salvar} className="card-soft space-y-3 p-4">
      <p className="font-semibold">{inicial.id ? t("cart.editar") : t("cart.novo")}</p>
      <label className="block space-y-1 text-sm">{t("cart.nome")}<Input autoFocus required value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} placeholder={t("cart.nomeEx")} /></label>
      <label className="block space-y-1 text-sm">{t("cart.limite")}<MoneyInput value={f.limite} onChange={(e) => setF({ ...f, limite: e.target.value })} /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1 text-sm">{t("cart.fechamento")}<Input type="number" min={1} max={31} value={f.fechamento} onChange={(e) => setF({ ...f, fechamento: e.target.value })} /></label>
        <label className="block space-y-1 text-sm">{t("cart.vencimento")}<Input type="number" min={1} max={31} value={f.vencimento} onChange={(e) => setF({ ...f, vencimento: e.target.value })} /></label>
      </div>
      <div className="flex gap-2"><Button type="submit" disabled={busy} className="flex-1 rounded-xl">{t("common.salvar")}</Button><Button type="button" variant="ghost" onClick={onClose}>{t("common.cancelar")}</Button></div>
    </form>
  );
}

function CartaoCard({ c, fs, onEditar }: { c: Cartao; fs: Fatura[]; onEditar: () => void }) {
  const { data: cats = [] } = useCategorias(); const refresh = useRefresh(); const hoje = todayISO();
  const [compra, setCompra] = useState(false); const [busy, setBusy] = useState(false); const [apagar, setApagar] = useState(false);
  const [n, setN] = useState({ desc: "", valor: "", data: hoje, parcelas: "1" });
  const [pag, setPag] = useState<{ data: string; valor: string } | null>(null);
  const usado = limiteUsado(c, fs); const livre = c.limite - usado;
  const abertas = fs.filter((f) => !f.paga); const atual = abertas[0];
  async function rodar(f: () => Promise<void>) { setBusy(true); try { await f(); refresh(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } }
  async function novaCompra(e: React.FormEvent) {
    e.preventDefault(); const v = lerValor(n.valor), p = parseInt(n.parcelas) || 1;
    if (!(v > 0) || !n.desc.trim() || !(p >= 1 && p <= 99)) return void toast.error(t("comp.confira"));
    await rodar(async () => { await registrar({ tipo: "cart", descricao: n.desc.trim(), valor: v, data: n.data, vezes: p, cartaoId: c.id }, cats); toast.success(t("cart.compraSalva")); setN({ desc: "", valor: "", data: hoje, parcelas: "1" }); setCompra(false); });
  }
  async function pagar(f: Fatura) {
    if (!pag) return; const v = lerValor(pag.valor); if (!(v > 0)) return void toast.error(t("common.valorInvalido"));
    await rodar(async () => { const r = await supabase.from("confirmacoes").insert({ tipo: "saida", origem_id: c.id, data: pag.data, valor: v }); if (r.error) throw r.error; setPag(null); toast.success(t("cart.faturaPaga")); });
  }
  async function desfazerPag(f: Fatura) { if (f.confId) await rodar(async () => { const r = await supabase.from("confirmacoes").delete().eq("id", f.confId!); if (r.error) throw r.error; }); }
  async function apagarCompra(id: string) { await rodar(async () => { const r = await supabase.from("avulsos").delete().eq("id", id); if (r.error) throw r.error; }); }
  const ultimaPaga = [...fs].reverse().find((f) => f.paga);
  return (
    <section className="space-y-3">
      <div className="rounded-3xl bg-gradient-to-br from-violet-600 to-indigo-700 p-5 text-white shadow-lg">
        <div className="flex items-start justify-between">
          <div><p className="text-xs opacity-80">{t("c.cartao")}</p><p className="text-lg font-bold">{c.nome}</p></div>
          <div className="flex gap-1">
            <button type="button" onClick={onEditar} aria-label={t("common.editar")} className="grid size-8 place-items-center rounded-full bg-white/15"><Pencil className="size-4" /></button>
            <button type="button" onClick={() => setApagar(!apagar)} aria-label={t("common.excluir")} className="grid size-8 place-items-center rounded-full bg-white/15"><Trash2 className="size-4" /></button>
          </div>
        </div>
        <p className="mt-4 text-xs opacity-80">{t("cart.disponivel")}</p>
        <p className="text-2xl font-bold tabular-nums">{formatBRL(livre)}</p>
        <Progress value={c.limite > 0 ? Math.min(100, (usado / c.limite) * 100) : 0} className="mt-2 h-1.5 bg-white/25 [&>div]:bg-white" />
        <div className="mt-1 flex justify-between text-[11px] opacity-90"><span>{t("cart.usado")} {formatBRL(usado)}</span><span>{t("cart.limite")} {formatBRL(c.limite)}</span></div>
        <p className="mt-2 text-[11px] opacity-80">{t("cart.ciclo", { f: c.fechamento, v: c.vencimento })}</p>
      </div>
      {apagar && <div className="card-soft space-y-2 border border-destructive/40 p-3 text-sm">
        <p>{t("cart.excluirConfirm")}</p>
        <div className="flex gap-2"><Button size="sm" variant="destructive" disabled={busy} onClick={() => rodar(() => excluirCartao(c.id))}>{t("common.excluir")}</Button><Button size="sm" variant="ghost" onClick={() => setApagar(false)}>{t("common.cancelar")}</Button></div>
      </div>}

      <div className="card-soft p-4">
        {atual ? <>
          <div className="flex items-baseline justify-between"><h3 className="font-semibold">{t("cart.faturaAtual")}</h3><span className="font-bold tabular-nums text-expense">− {formatBRL(atual.total)}</span></div>
          <p className={cn("text-xs", atual.vencimento < hoje ? "font-semibold text-destructive" : "text-muted-foreground")}>{t(atual.vencimento < hoje ? "h.venceu" : "comp.vence", { d: formatDate(atual.vencimento) })}</p>
          <div className="mt-2 divide-y text-sm">
            {atual.compras.map((a) => (
              <div key={a.id} className="flex items-center gap-2 py-2">
                <span className="min-w-0 flex-1"><span className="block truncate">{a.descricao}</span><span className="text-xs text-muted-foreground">{formatDate(a.data)}</span></span>
                <span className="tabular-nums">{formatBRL(Number(a.valor))}</span>
                <button type="button" aria-label={t("common.excluir")} disabled={busy} onClick={() => apagarCompra(a.id)} className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"><Trash2 className="size-3.5" /></button>
              </div>
            ))}
          </div>
          {!pag ? <Button className="mt-2 w-full rounded-xl" onClick={() => setPag({ data: hoje, valor: paraValor(atual.total) })}><Check />{t("cart.pagarFatura")}</Button> : (
            <div className="mt-2 space-y-2 rounded-xl border p-3">
              <div className="flex gap-2">
                <label className="flex-1 text-[11px] text-muted-foreground">{t("cal.data")}<Input type="date" value={pag.data} onChange={(e) => setPag({ ...pag, data: e.target.value })} className="h-9" /></label>
                <label className="w-32 text-[11px] text-muted-foreground">{t("cal.valorReal")}<MoneyInput value={pag.valor} onChange={(e) => setPag({ ...pag, valor: e.target.value })} className="h-9" /></label>
              </div>
              <div className="flex gap-2"><Button size="sm" disabled={busy} onClick={() => pagar(atual)}>{t("cal.paguei")}</Button><Button size="sm" variant="ghost" onClick={() => setPag(null)}>{t("common.cancelar")}</Button></div>
            </div>
          )}
        </> : <p className="text-sm text-muted-foreground">{t("cart.semFatura")}</p>}
        {abertas.length > 1 && <div className="mt-3 border-t pt-2 text-xs">
          <p className="mb-1 font-medium text-muted-foreground">{t("cart.proximas")}</p>
          {abertas.slice(1, 7).map((f) => <p key={f.vencimento} className="flex justify-between py-0.5"><span>{formatDate(f.vencimento)}</span><span className="tabular-nums">{formatBRL(f.total)}</span></p>)}
        </div>}
        {ultimaPaga && <p className="mt-3 flex items-center justify-between border-t pt-2 text-xs text-income">
          <span><Check className="mr-1 inline size-3.5" />{t("cart.ultimaPaga", { d: formatDate(ultimaPaga.pagaEm ?? ultimaPaga.vencimento), v: formatBRL(ultimaPaga.valorPago ?? ultimaPaga.total) })}</span>
          <button type="button" className="text-muted-foreground underline" onClick={() => desfazerPag(ultimaPaga)}>{t("comp.desfazer")}</button></p>}
      </div>

      {!compra ? <Button variant="outline" className="w-full rounded-xl" onClick={() => setCompra(true)}><Plus />{t("cart.novaCompra")}</Button> : (
        <form onSubmit={novaCompra} className="card-soft space-y-3 p-4">
          <p className="font-semibold">{t("cart.novaCompra")} · {c.nome}</p>
          <Input autoFocus required placeholder={t("cal.descricao")} value={n.desc} onChange={(e) => setN({ ...n, desc: e.target.value })} />
          <div className="grid grid-cols-3 gap-2">
            <label className="col-span-1 text-[11px] text-muted-foreground">{t("cart.total")}<MoneyInput value={n.valor} onChange={(e) => setN({ ...n, valor: e.target.value })} /></label>
            <label className="text-[11px] text-muted-foreground">{t("ini.parcelas")}<Input type="number" min={1} max={99} value={n.parcelas} onChange={(e) => setN({ ...n, parcelas: e.target.value })} /></label>
            <label className="text-[11px] text-muted-foreground">{t("cal.data")}<Input type="date" value={n.data} onChange={(e) => setN({ ...n, data: e.target.value })} /></label>
          </div>
          {parseInt(n.parcelas) > 1 && lerValor(n.valor) > 0 && <p className="text-xs text-muted-foreground">{t("cart.emParcelas", { n: parseInt(n.parcelas), v: formatBRL(lerValor(n.valor) / parseInt(n.parcelas)) })}</p>}
          <div className="flex gap-2"><Button type="submit" disabled={busy} className="flex-1 rounded-xl">{t("common.salvar")}</Button><Button type="button" variant="ghost" onClick={() => setCompra(false)}>{t("common.cancelar")}</Button></div>
        </form>
      )}
    </section>
  );
}

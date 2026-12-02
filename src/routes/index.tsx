import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2, X, Check } from "lucide-react";
import { PageHeader } from "@/components/cifra/AppShell";
import { MovList, type Mov } from "@/components/cifra/Items";
import { F } from "@/components/cifra/CompromissoForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/lib/supabase";
import { useAvulsos, useCategorias, useCompromissos, useEntradas, useGastos, useParcelas, usePerfil, useRefresh } from "@/lib/queries";
import { movimentosDoDia } from "@/lib/movimentos";
import { saldoAtual, metaDiaria, diasNoMes } from "@/lib/rules";
import { formatBRL, formatLongDate, todayISO } from "@/lib/finance";
import { QUIZ, nomeCategoria, useMetaDiaria } from "@/lib/meta";
import { t, type Key } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Hoje · Cifra App" }, { name: "description", content: "Saldo atual, gastos do dia e meta diária." }, { property: "og:title", content: "Hoje · Cifra App" }, { property: "og:description", content: "Saldo atual, gastos do dia e meta diária." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Hoje,
});

function saudacao(nome: string) {
  const h = new Date().getHours();
  return t(h < 12 ? "greet.morning" : h < 18 ? "greet.afternoon" : "greet.evening", { nome });
}

function Hoje() {
  const { data: parcelas = [] } = useParcelas(); const { data: comps = [] } = useCompromissos(); const { data: entradas = [] } = useEntradas();
  const { data: avulsos = [] } = useAvulsos(); const { data: gastos = [] } = useGastos(); const { data: perfil } = usePerfil();
  const hoje = todayISO();
  const saldo = saldoAtual(hoje, entradas, parcelas, avulsos, gastos);
  const doDia: Mov[] = [...movimentosDoDia(hoje, parcelas, comps, entradas),
    ...avulsos.filter((a) => a.data === hoje).map((a): Mov => ({ key: "a" + a.id, tipo: "out", titulo: a.descricao, sub: t("mov.avulso"), valor: Number(a.valor), data: hoje }))];
  const atrasadas = parcelas.filter((p) => p.situacao !== "paga" && p.vencimento < hoje && !comps.find((c) => c.id === p.compromisso_id)?.encerrado).length;

  return (
    <>
      <PageHeader title={saudacao(perfil?.apelido ?? "")} subtitle={formatLongDate(new Date())} />
      <div className="-mt-5 space-y-4 px-4">
        <section className="card-soft p-4">
          <p className="text-xs text-muted-foreground">{t("home.saldo")}</p>
          <p className={cn("mt-1 text-3xl font-bold tabular-nums", saldo < 0 ? "text-expense" : "text-foreground")}>{saldo < 0 ? "− " : ""}{formatBRL(Math.abs(saldo))}</p>
        </section>
        {atrasadas > 0 && <Link to="/compromissos" className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm font-medium text-warning">⚠ {t("home.atrasadas", { n: atrasadas })}</Link>}
        {doDia.length > 0 && <section className="card-soft px-4 pt-4 pb-1"><h2 className="font-semibold">{t("home.doDia")}</h2><MovList items={doDia} empty="" /></section>}
        <Gastos />
      </div>
    </>
  );
}

function Gastos() {
  const { data: gastos = [] } = useGastos(); const { data: cats = [] } = useCategorias(); const refresh = useRefresh();
  const { meta } = useMetaDiaria();
  const hoje = todayISO();
  const doDia = gastos.filter((g) => g.data === hoje);
  const total = doDia.reduce((s, g) => s + Number(g.valor), 0);
  const [valor, setValor] = useState(""); const [desc, setDesc] = useState(""); const [cat, setCat] = useState<string | null>(null);
  const [editCat, setEditCat] = useState(false); const [nova, setNova] = useState(""); const [quiz, setQuiz] = useState(false);
  const estourou = meta !== null && total > meta;

  async function add(e: React.FormEvent) {
    e.preventDefault(); const v = Number(valor.replace(",", "."));
    if (!(v > 0)) return void toast.error(t("common.valorInvalido"));
    const { error } = await supabase.from("gastos_diarios").insert({ valor: v, data: hoje, categoria_id: cat, descricao: desc || null });
    if (error) return void toast.error(error.message);
    toast.success(t("gasto.salvo")); setValor(""); setDesc(""); refresh();
  }
  async function del(id: string) { const { error } = await supabase.from("gastos_diarios").delete().eq("id", id); if (error) toast.error(error.message); else refresh(); }
  async function addCat() {
    if (!nova.trim()) return;
    const { error } = await supabase.from("categorias").insert({ nome: nova.trim() }); if (error) return void toast.error(error.message);
    setNova(""); refresh();
  }
  async function delCat(id: string) { const { error } = await supabase.from("categorias").delete().eq("id", id); if (error) toast.error(error.message); else { if (cat === id) setCat(null); refresh(); } }

  return (
    <section className="card-soft space-y-4 p-4">
      <h2 className="font-semibold">{t("gasto.title")}</h2>
      {meta === null ? (
        <div className="rounded-xl bg-accent p-3 text-sm text-accent-foreground"><p>{t("x.semInfo")}</p>
          <Button size="sm" className="mt-2 rounded-full" onClick={() => setQuiz(true)}>{t("gasto.semMeta")}</Button></div>
      ) : (
        <div>
          <div className="flex justify-between text-sm"><span>{t("gasto.gastoHoje")}: <b className="tabular-nums">{formatBRL(total)}</b></span><span className="text-muted-foreground">{t("gasto.meta")}: {formatBRL(meta)}</span></div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(total)} aria-valuemax={Math.round(meta)} aria-label={t("gasto.meta")}>
            <div className={cn("h-full rounded-full transition-all", estourou ? "bg-expense" : "bg-primary")} style={{ width: `${Math.min(100, meta > 0 ? (total / meta) * 100 : 100)}%` }} />
          </div>
          <p className={cn("mt-1 text-xs font-medium", estourou ? "text-expense" : "text-muted-foreground")}>
            {estourou ? `⚠ ${t("gasto.estourou", { v: formatBRL(total - meta) })}` : t("gasto.restante", { v: formatBRL(meta - total) })}
          </p>
          <button type="button" onClick={() => setQuiz(true)} className="mt-1 text-xs font-semibold text-primary">{t("gasto.refazer")}</button>
        </div>
      )}
      <form onSubmit={add} className="space-y-3">
        <div className="flex items-center justify-between"><p className="text-sm font-medium">{t("gasto.categoria")}</p>
          <button type="button" onClick={() => setEditCat(!editCat)} aria-label={t("cat.editar")} className="grid size-8 place-items-center rounded-full hover:bg-muted">{editCat ? <Check className="size-4" /> : <Pencil className="size-4" />}</button></div>
        <div className="flex flex-wrap gap-2">
          {cats.map((c) => (
            <span key={c.id} className="relative">
              <button type="button" onClick={() => setCat(cat === c.id ? null : c.id)} aria-pressed={cat === c.id}
                className={cn("rounded-full border px-3 py-1.5 text-sm", cat === c.id ? "border-primary bg-primary text-primary-foreground" : "bg-card")}>{nomeCategoria(c)}</button>
              {editCat && <button type="button" onClick={() => delCat(c.id)} aria-label={t("cat.remover", { n: nomeCategoria(c) })} className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-destructive text-destructive-foreground"><X className="size-3" /></button>}
            </span>
          ))}
        </div>
        {editCat && <div className="flex gap-2"><Input value={nova} onChange={(e) => setNova(e.target.value)} placeholder={t("cat.nova")} /><Button type="button" variant="outline" onClick={addCat}><Plus />{t("cat.add")}</Button></div>}
        <div className="grid grid-cols-2 gap-3">
          <Input inputMode="decimal" required value={valor} onChange={(e) => setValor(e.target.value)} placeholder="R$ 0,00" aria-label={t("common.valor")} />
          <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={t("gasto.descricao")} />
        </div>
        <Button type="submit" className="h-11 w-full rounded-xl"><Plus />{t("gasto.registrar")}</Button>
      </form>
      <div className="divide-y">
        {!doDia.length && <p className="py-3 text-center text-sm text-muted-foreground">{t("gasto.nenhum")}</p>}
        {doDia.map((g) => (
          <div key={g.id} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{nomeCategoria(cats.find((c) => c.id === g.categoria_id))}</p>{g.descricao && <p className="truncate text-xs text-muted-foreground">{g.descricao}</p>}</div>
            <span className="font-semibold tabular-nums text-expense">− {formatBRL(g.valor)}</span>
            <Button size="icon" variant="ghost" aria-label={t("common.excluir")} onClick={() => del(g.id)}><Trash2 className="size-4" /></Button>
          </div>
        ))}
      </div>
      {quiz && <Quiz open={quiz} onOpenChange={setQuiz} />}
    </section>
  );
}

function Quiz({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { data: perfil } = usePerfil(); const { fixos } = useMetaDiaria(); const refresh = useRefresh();
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(QUIZ.map((k) => [k, perfil?.gastos_mensais?.[k] ? String(perfil.gastos_mensais[k]) : ""])));
  const nums = Object.fromEntries(QUIZ.map((k) => [k, Number((v[k] ?? "").replace(",", ".")) || 0]));
  const soma = Object.values(nums).reduce((s, x) => s + x, 0);
  const d = new Date(); const meta = metaDiaria(soma, fixos, diasNoMes(d.getFullYear(), d.getMonth()));
  async function salvar() {
    if (!perfil) return;
    const { error } = await supabase.from("perfis").update({ gastos_mensais: nums }).eq("user_id", perfil.user_id);
    if (error) return void toast.error(t("x.erroPerfil"));
    refresh(); onOpenChange(false);
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-3xl">
        <SheetHeader><SheetTitle>{t("quiz.title")}</SheetTitle></SheetHeader>
        <div className="space-y-3 px-4 pb-8">
          <p className="text-sm text-muted-foreground">{t("quiz.desc")}</p>
          {QUIZ.map((k) => <F key={k} l={t(`quiz.${k}` as Key)} id={"q" + k}><Input id={"q" + k} inputMode="decimal" value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} placeholder="0,00" /></F>)}
          {soma > 0 && <div className="rounded-xl bg-accent p-3 text-sm text-accent-foreground"><p className="font-medium">{t("quiz.resultado", { v: formatBRL(meta) })}</p>{fixos > 0 && <p className="mt-1 text-xs">{t("quiz.descontado", { v: formatBRL(fixos) })}</p>}</div>}
          <Button className="h-12 w-full rounded-xl" disabled={soma <= 0} onClick={salvar}>{t("quiz.salvar")}</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

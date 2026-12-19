import { createFileRoute, Link } from "@tanstack/react-router";
import { MoneyInput } from "@/components/cifra/MoneyInput";
import { lerValor, paraValor } from "@/lib/valor";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, CalendarClock, Check, FileText, Paperclip, Pencil, Undo2, Archive } from "lucide-react";
import { PageHeader } from "@/components/cifra/AppShell";
import { CompromissoForm } from "@/components/cifra/CompromissoForm";
import { StatusBadge } from "@/components/cifra/Items";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/lib/supabase";
import { useComprovantes, useCompromissos, useConfirmacoes, useParcelas, useRefresh } from "@/lib/queries";
import { formatBRL, formatDate, resumoCompromisso, situacaoEfetiva, todayISO, type Parcela } from "@/lib/finance";

export const Route = createFileRoute("/compromissos/$id")({
  head: () => ({ meta: [{ title: "Compromisso · Cifra App" }, { name: "description", content: "Detalhes e parcelas do compromisso." }, { property: "og:title", content: "Compromisso · Cifra App" }, { property: "og:description", content: "Detalhes e parcelas do compromisso." }] }),
  component: Detalhe,
});

function Detalhe() {
  const { id } = Route.useParams();
  const { data: comps = [], isLoading } = useCompromissos(); const { data: todas = [] } = useParcelas(); const { data: comprovantes = [] } = useComprovantes();
  const refresh = useRefresh();
  const [edit, setEdit] = useState(false);
  const [pagar, setPagar] = useState<Parcela | null>(null);
  const [dataPag, setDataPag] = useState(todayISO()); const [corrigir, setCorrigir] = useState(false); const [sel, setSel] = useState<Set<string>>(new Set()); const [valorPag, setValorPag] = useState("");
  const { data: confs = [] } = useConfirmacoes();
  const c = comps.find((x) => x.id === id);
  const ps = todas.filter((p) => p.compromisso_id === id).sort((a, b) => a.numero - b.numero);
  if (isLoading) return <PageHeader title="Carregando…" />;
  if (!c) return <><PageHeader title="Não encontrado" /><div className="p-4"><Link to="/compromissos" className="text-primary">Voltar</Link></div></>;
  const r = resumoCompromisso(ps);

  async function confirmarPagamento() {
    if (!pagar) return;
    // The real amount paid can differ from the planned installment (interest, discount); the balance uses the real one.
    const real = lerValor(valorPag);
    if (!(real > 0)) return void toast.error("Informe o valor pago.");
    const { error } = await supabase.from("parcelas").update({ situacao: "paga", data_pagamento: dataPag }).eq("id", pagar.id);
    if (!error) { await supabase.from("confirmacoes").delete().eq("origem_id", pagar.id); await supabase.from("confirmacoes").insert({ tipo: "saida", origem_id: pagar.id, data: dataPag, valor: real }); }
    if (error) return void toast.error(error.message);
    toast.success(`Parcela ${pagar.numero} marcada como paga`); setPagar(null); refresh();
  }
  // Installments that were paid long ago but marked as paid on another day (e.g. when they were first entered in the app).
  const antigas = ps.filter((p) => p.situacao === "paga" && p.data_pagamento && p.data_pagamento.slice(0, 7) !== p.vencimento.slice(0, 7));
  async function corrigirAntigas() {
    if (!sel.size) return;
    const alvo = ps.filter((p) => sel.has(p.id));
    for (const p of alvo) {
      const { error } = await supabase.from("parcelas").update({ data_pagamento: p.vencimento }).eq("id", p.id);
      if (error) return void toast.error(error.message);
      await supabase.from("confirmacoes").delete().eq("origem_id", p.id);
    }
    toast.success(`${alvo.length} parcela(s) ajustada(s)`); setCorrigir(false); refresh();
  }
  async function desfazer(p: Parcela) {
    const { error } = await supabase.from("parcelas").update({ situacao: "pendente", data_pagamento: null }).eq("id", p.id);
    await supabase.from("confirmacoes").delete().eq("origem_id", p.id);
    if (error) toast.error(error.message); else refresh();
  }
  async function anexar(p: Parcela, file: File) {
    const { data: u } = await supabase.auth.getUser(); if (!u.user) return;
    const safe = file.name.replace(/[^\w.\-]+/g, "_");
    const path = `${u.user.id}/${p.id}/${Date.now()}-${safe}`;
    const t = toast.loading("Enviando comprovante…");
    const { error } = await supabase.storage.from("comprovantes").upload(path, file, { contentType: file.type });
    if (error) return void toast.error(error.message, { id: t });
    const { error: e2 } = await supabase.from("comprovantes").insert({ parcela_id: p.id, arquivo_path: path, nome_arquivo: file.name });
    if (e2) return void toast.error(e2.message, { id: t });
    toast.success("Comprovante anexado", { id: t }); refresh();
  }
  async function abrir(path: string) {
    const w = window.open("", "_blank");
    const { data, error } = await supabase.storage.from("comprovantes").createSignedUrl(path, 300);
    if (error || !data) { w?.close(); return void toast.error(error?.message ?? "Erro ao abrir"); }
    if (w) w.location.href = data.signedUrl; else window.location.href = data.signedUrl;
  }
  async function encerrar() {
    const { error } = await supabase.from("compromissos").update({ encerrado: !c!.encerrado }).eq("id", c!.id);
    if (error) toast.error(error.message); else { toast.success(c!.encerrado ? "Compromisso reaberto" : "Compromisso encerrado"); refresh(); }
  }

  return (
    <>
      <PageHeader title={c.nome} subtitle={c.destinatario || "Compromisso"} action={
        <Link to="/compromissos" aria-label="Voltar" className="grid size-10 place-items-center rounded-full bg-brand-foreground/10"><ArrowLeft className="size-5" /></Link>} />
      <div className="-mt-5 space-y-4 px-4">
        <section className="card-soft space-y-3 p-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <Info l="Parcela" v={`− ${formatBRL(c.valor_parcela)}`} cls="text-expense" />
            <Info l="Vencimento" v={`Todo dia ${c.dia_vencimento}`} />
            <Info l="Início" v={formatDate(c.data_inicio)} />
            <Info l="Término" v={formatDate(c.data_termino)} />
            <Info l="Já pago" v={formatBRL(r.totalPago)} />
            <Info l="Falta pagar" v={formatBRL(r.totalFalta)} />
          </div>
          <Progress value={r.pct * 100} className="h-2" />
          <p className="text-xs text-muted-foreground">{r.pagas} de {ps.length} parcelas pagas · {r.faltam} faltam</p>
          {c.observacoes && <p className="rounded-xl bg-muted p-3 text-sm">{c.observacoes}</p>}
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setEdit(true)}><Pencil />Editar</Button>
            <Button variant="outline" className="flex-1 rounded-xl" onClick={encerrar}><Archive />{c.encerrado ? "Reabrir" : "Encerrar"}</Button>
          </div>
          {antigas.length > 0 && <Button variant="secondary" className="w-full rounded-xl" onClick={() => { setSel(new Set(antigas.map((p) => p.id))); setCorrigir(true); }}><CalendarClock />Ajustar parcelas pagas antes do app ({antigas.length})</Button>}
        </section>
        <section className="card-soft divide-y px-4">
          {ps.map((p) => {
            const s = situacaoEfetiva(p); const docs = comprovantes.filter((d) => d.parcela_id === p.id);
            return (
              <div key={p.id} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <div><p className="font-medium">Parcela {p.numero}<span className="text-muted-foreground">/{c.total_parcelas}</span></p>
                    <p className="text-xs text-muted-foreground">Vence {formatDate(p.vencimento)}{p.data_pagamento ? ` · Paga em ${formatDate(p.data_pagamento)}` : ""}
                      {(() => { const r = confs.find((x) => x.origem_id === p.id); return r && Number(r.valor) !== Number(p.valor) ? ` · Pago ${formatBRL(Number(r.valor))}` : ""; })()}</p></div>
                  <div className="flex flex-col items-end gap-1"><span className="font-semibold tabular-nums text-expense">− {formatBRL(p.valor)}</span><StatusBadge s={s} /></div>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {s !== "paga"
                    ? <Button size="sm" className="rounded-full" onClick={() => { setDataPag(todayISO()); setValorPag(paraValor(Number(p.valor))); setPagar(p); }}><Check />Marcar como paga</Button>
                    : <Button size="sm" variant="ghost" className="rounded-full" onClick={() => desfazer(p)}><Undo2 />Desfazer</Button>}
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 text-sm font-medium">
                    <Paperclip className="size-4" />Comprovante
                    <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) anexar(p, f); e.target.value = ""; }} />
                  </label>
                </div>
                {docs.map((d) => (
                  <button key={d.id} onClick={() => abrir(d.arquivo_path)} className="mt-2 flex w-full items-center gap-2 rounded-lg bg-muted px-3 py-2 text-left text-sm text-info">
                    <FileText className="size-4 shrink-0" /><span className="truncate">{d.nome_arquivo}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </section>
      </div>
      <Dialog open={!!pagar} onOpenChange={(o) => !o && setPagar(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Pagar parcela {pagar?.numero}</DialogTitle></DialogHeader>
          <label className="space-y-1.5 text-sm font-medium">Data em que você pagou<Input type="date" value={dataPag} onChange={(e) => setDataPag(e.target.value)} /></label>
          <label className="space-y-1.5 text-sm font-medium">Valor pago de verdade (R$)<MoneyInput value={valorPag} onChange={(e) => setValorPag(e.target.value)} />
            <span className="block text-xs font-normal text-muted-foreground">Previsto: {formatBRL(Number(pagar?.valor ?? 0))}. Se pagou com juros ou desconto, coloque o valor real: é ele que sai do seu saldo.</span></label>
          <Button className="h-11 rounded-xl" onClick={confirmarPagamento}>Confirmar pagamento</Button>
        </DialogContent>
      </Dialog>
      <Dialog open={corrigir} onOpenChange={setCorrigir}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Parcelas pagas antes do app</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Estas parcelas estão marcadas como pagas num dia diferente do vencimento. Se foram pagas antes de você usar o app, marque-as: ficam só como registro de pagas e não contam como saída em nenhum mês nem no saldo.</p>
          <div className="divide-y">
            {antigas.map((p) => (
              <label key={p.id} className="flex items-center gap-3 py-2 text-sm">
                <input type="checkbox" className="size-4" checked={sel.has(p.id)} onChange={(e) => { const n = new Set(sel); if (e.target.checked) n.add(p.id); else n.delete(p.id); setSel(n); }} />
                <span className="flex-1">Parcela {p.numero} · vence {formatDate(p.vencimento)}</span>
                <span className="text-xs text-muted-foreground">marcada em {formatDate(p.data_pagamento)}</span>
              </label>
            ))}
          </div>
          <Button className="h-11 rounded-xl" disabled={!sel.size} onClick={corrigirAntigas}>Ajustar {sel.size} parcela(s)</Button>
        </DialogContent>
      </Dialog>
      {edit && <CompromissoForm open={edit} onOpenChange={setEdit} compromisso={c} parcelas={ps} onSaved={() => refresh()} />}
    </>
  );
}
function Info({ l, v, cls }: { l: string; v: string; cls?: string }) {
  return <div><p className="text-xs text-muted-foreground">{l}</p><p className={`font-semibold tabular-nums ${cls ?? ""}`}>{v}</p></div>;
}

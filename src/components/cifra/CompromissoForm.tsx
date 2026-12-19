import { useState } from "react";
import { MoneyInput } from "@/components/cifra/MoneyInput";
import { lerValor, paraValor } from "@/lib/valor";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { formatDate, gerarVencimentos, todayISO, type Compromisso, type Parcela } from "@/lib/finance";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/lib/i18n";
import { useTopicos } from "@/lib/queries";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export function CompromissoForm({ open, onOpenChange, compromisso, parcelas = [], onSaved, topicoId }: {
  open: boolean; onOpenChange: (o: boolean) => void; compromisso?: Compromisso; parcelas?: Parcela[]; onSaved: (id: string) => void; topicoId?: string | null | undefined;
}) {
  const c = compromisso; const { data: topicos = [] } = useTopicos();
  const [topico, setTopico] = useState<string>(c ? (c.topico_id ?? "") : (topicoId ?? ""));
  const [f, setF] = useState({
    nome: c?.nome ?? "", destinatario: c?.destinatario ?? "", valor_parcela: c ? paraValor(Number(c.valor_parcela)) : "",
    total_parcelas: c ? String(c.total_parcelas) : "", dia_vencimento: c ? String(c.dia_vencimento) : "10",
    data_inicio: c?.data_inicio ?? todayISO(), observacoes: c?.observacoes ?? ""
  });
  const [saving, setSaving] = useState(false);
  const [pagas, setPagas] = useState<{ id: string; datas: string[]; marcadas: Set<number> } | null>(null);
  async function salvarPagas() {
    if (!pagas) return;
    const nums = [...pagas.marcadas];
    if (nums.length) {
      setSaving(true);
      // Paid before using the app: marked as paid on their own due dates, with no confirmation,
      // so they are a record only and never change today's balance.
      for (const n of nums) {
        const { error } = await supabase.from("parcelas").update({ situacao: "paga", data_pagamento: pagas.datas[n - 1] }).eq("compromisso_id", pagas.id).eq("numero", n);
        if (error) { setSaving(false); return void toast.error(error.message); }
      }
      setSaving(false);
    }
    const id = pagas.id; setPagas(null); onSaved(id); onOpenChange(false);
  }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const valor = lerValor(f.valor_parcela), total = parseInt(f.total_parcelas), dia = parseInt(f.dia_vencimento);
    if (!(valor > 0) || !(total > 0) || !(dia >= 1 && dia <= 31)) return void toast.error(t("comp.confira"));
    setSaving(true);
    try {
      const datas = gerarVencimentos(f.data_inicio, dia, total);
      const row = { nome: f.nome, destinatario: f.destinatario || null, valor_parcela: valor, total_parcelas: total, dia_vencimento: dia, data_inicio: f.data_inicio, data_termino: datas.at(-1)!, observacoes: f.observacoes || null, topico_id: topico || null };
      let id = c?.id;
      if (c) {
        const { error } = await supabase.from("compromissos").update(row).eq("id", c.id); if (error) throw error;
        // Regenerate unpaid installments; paid ones are kept as history.
        const pagas = new Set(parcelas.filter((p) => p.situacao === "paga").map((p) => p.numero));
        const { error: de } = await supabase.from("parcelas").delete().eq("compromisso_id", c.id).neq("situacao", "paga"); if (de) throw de;
        const novas = datas.map((v, i) => ({ compromisso_id: c.id, numero: i + 1, vencimento: v, valor, situacao: "pendente" })).filter((p) => !pagas.has(p.numero));
        if (novas.length) { const { error: ie } = await supabase.from("parcelas").insert(novas); if (ie) throw ie; }
      } else {
        const { data, error } = await supabase.from("compromissos").insert(row).select("id").single(); if (error) throw error;
        id = data.id as string;
        const { error: ie } = await supabase.from("parcelas").insert(datas.map((v, i) => ({ compromisso_id: id, numero: i + 1, vencimento: v, valor, situacao: "pendente" }))); if (ie) throw ie;
        // Second step: ask which installments were already paid before using the app.
        toast.success(t("comp.criado")); setSaving(false);
        if (datas[0]! < todayISO()) { setPagas({ id: id!, datas, marcadas: new Set() }); return; }
      }
      if (c) toast.success(t("comp.atualizado"));
      onSaved(id!); onOpenChange(false);
    } catch (err) { toast.error((err as Error).message); } finally { setSaving(false); }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-3xl">
        <SheetHeader><SheetTitle>{c ? t("comp.editar") : t("comp.novo")}</SheetTitle></SheetHeader>
        {pagas ? (
          <div className="space-y-3 px-4 pb-8">
            <p className="text-base font-semibold">{t("comp.jaPagas")}</p>
            <p className="text-xs text-muted-foreground">{t("comp.jaPagasInfo")}</p>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="secondary" onClick={() => setPagas({ ...pagas, marcadas: new Set(pagas.datas.map((d, i) => [d, i + 1] as const).filter(([d]) => d < todayISO()).map(([, n]) => n)) })}>{t("comp.marcarAteHoje")}</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setPagas({ ...pagas, marcadas: new Set() })}>{t("comp.limpar")}</Button>
            </div>
            <div className="max-h-[50vh] divide-y overflow-y-auto rounded-xl border">
              {pagas.datas.map((d, i) => {
                const n = i + 1; const on = pagas.marcadas.has(n); const futura = d >= todayISO();
                return (
                  <label key={n} className={cn("flex items-center gap-3 px-3 py-2.5", on && "bg-income/10")}>
                    <span className="w-8 text-right text-sm font-bold tabular-nums text-muted-foreground">{n}</span>
                    <span className="flex-1 text-sm">{t("comp.vence", { d: formatDate(d) })}{futura && <span className="ml-1 text-xs text-muted-foreground">· {t("comp.aVencer")}</span>}</span>
                    <input type="checkbox" className="size-5 accent-[var(--income)]" checked={on} onChange={(e) => { const m = new Set(pagas.marcadas); if (e.target.checked) m.add(n); else m.delete(n); setPagas({ ...pagas, marcadas: m }); }} />
                  </label>
                );
              })}
            </div>
            <Button type="button" disabled={saving} onClick={salvarPagas} className="h-12 w-full rounded-xl">
              {pagas.marcadas.size ? t("comp.salvarPagas", { n: pagas.marcadas.size }) : t("comp.nenhumaPaga")}</Button>
          </div>
        ) : (
        <form onSubmit={save} className="space-y-4 px-4 pb-8">
          {!c && <p className="rounded-xl bg-primary/10 px-3 py-2 text-xs text-primary">{t("comp.orientacao")}</p>}
          <F l={t("common.nome")} id="nome"><Input id="nome" required value={f.nome} onChange={set("nome")} placeholder={t("comp.nomeEx")} /></F>
          <F l={t("comp.dest")} id="dest"><Input id="dest" value={f.destinatario} onChange={set("destinatario")} placeholder={t("comp.destEx")} /></F>
          <div className="grid grid-cols-2 gap-3">
            <F l={t("comp.valorParcela")} id="valor"><MoneyInput id="valor" required value={f.valor_parcela} onChange={set("valor_parcela")} placeholder="0,00" /></F>
            <F l={t("comp.nParcelas")} id="tot"><Input id="tot" type="number" min={1} required value={f.total_parcelas} onChange={set("total_parcelas")} /></F>
            <F l={t("comp.inicio")} id="ini"><Input id="ini" type="date" required value={f.data_inicio} onChange={set("data_inicio")} /></F>
            <F l={t("comp.diaVenc")} id="dia"><Input id="dia" type="number" min={1} max={31} required value={f.dia_vencimento} onChange={set("dia_vencimento")} /></F>
          </div>
          <F l={t("comp.topico")} id="top"><select id="top" value={topico} onChange={(e) => setTopico(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">{t("topico.sem")}</option>{topicos.map((tp) => <option key={tp.id} value={tp.id}>{tp.nome}</option>)}</select></F>
          <F l={t("comp.obs")} id="obs"><Textarea id="obs" value={f.observacoes} onChange={set("observacoes")} /></F>
          {c && <p className="text-xs text-muted-foreground">{t("comp.mantidas")}</p>}
          <Button type="submit" disabled={saving} className="h-12 w-full rounded-xl">{saving ? t("common.salvando") : t("common.salvar")}</Button>
        </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
export function F({ l, id, children }: { l: string; id: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label htmlFor={id}>{l}</Label>{children}</div>;
}

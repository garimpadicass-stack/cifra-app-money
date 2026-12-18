import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { gerarVencimentos, todayISO, type Compromisso, type Parcela } from "@/lib/finance";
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
    nome: c?.nome ?? "", destinatario: c?.destinatario ?? "", valor_parcela: c ? String(c.valor_parcela) : "",
    total_parcelas: c ? String(c.total_parcelas) : "", dia_vencimento: c ? String(c.dia_vencimento) : "10",
    data_inicio: c?.data_inicio ?? todayISO(), observacoes: c?.observacoes ?? "", ja_pagas: "",
  });
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const valor = Number(f.valor_parcela.replace(",", ".")), total = parseInt(f.total_parcelas), dia = parseInt(f.dia_vencimento);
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
        // Installments paid before using the app: marked as paid on their own due dates, with no
        // confirmation, so they never change today's balance (that money left the account long ago).
        const jaPagas = Math.min(Math.max(parseInt(f.ja_pagas) || 0, 0), total);
        const { error: ie } = await supabase.from("parcelas").insert(datas.map((v, i) => ({ compromisso_id: id, numero: i + 1, vencimento: v, valor,
          situacao: i < jaPagas ? "paga" : "pendente", data_pagamento: i < jaPagas ? v : null }))); if (ie) throw ie;
      }
      toast.success(c ? t("comp.atualizado") : t("comp.criado"));
      onSaved(id!); onOpenChange(false);
    } catch (err) { toast.error((err as Error).message); } finally { setSaving(false); }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-3xl">
        <SheetHeader><SheetTitle>{c ? t("comp.editar") : t("comp.novo")}</SheetTitle></SheetHeader>
        <form onSubmit={save} className="space-y-4 px-4 pb-8">
          <F l={t("common.nome")} id="nome"><Input id="nome" required value={f.nome} onChange={set("nome")} placeholder={t("comp.nomeEx")} /></F>
          <F l={t("comp.dest")} id="dest"><Input id="dest" value={f.destinatario} onChange={set("destinatario")} placeholder={t("comp.destEx")} /></F>
          <div className="grid grid-cols-2 gap-3">
            <F l={t("comp.valorParcela")} id="valor"><Input id="valor" inputMode="decimal" required value={f.valor_parcela} onChange={set("valor_parcela")} placeholder="0,00" /></F>
            <F l={t("comp.nParcelas")} id="tot"><Input id="tot" type="number" min={1} required value={f.total_parcelas} onChange={set("total_parcelas")} /></F>
            <F l={t("comp.inicio")} id="ini"><Input id="ini" type="date" required value={f.data_inicio} onChange={set("data_inicio")} /></F>
            <F l={t("comp.diaVenc")} id="dia"><Input id="dia" type="number" min={1} max={31} required value={f.dia_vencimento} onChange={set("dia_vencimento")} /></F>
          </div>
          {!c && <F l={t("comp.jaPagas")} id="jp"><Input id="jp" type="number" min={0} inputMode="numeric" value={f.ja_pagas} onChange={set("ja_pagas")} placeholder="0" />
            <p className="text-xs text-muted-foreground">{t("comp.jaPagasInfo")}</p></F>}
          <F l={t("comp.topico")} id="top"><select id="top" value={topico} onChange={(e) => setTopico(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">{t("topico.sem")}</option>{topicos.map((tp) => <option key={tp.id} value={tp.id}>{tp.nome}</option>)}</select></F>
          <F l={t("comp.obs")} id="obs"><Textarea id="obs" value={f.observacoes} onChange={set("observacoes")} /></F>
          {c && <p className="text-xs text-muted-foreground">{t("comp.mantidas")}</p>}
          <Button type="submit" disabled={saving} className="h-12 w-full rounded-xl">{saving ? t("common.salvando") : t("common.salvar")}</Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
export function F({ l, id, children }: { l: string; id: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label htmlFor={id}>{l}</Label>{children}</div>;
}

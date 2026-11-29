import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { gerarVencimentos, todayISO, type Compromisso, type Parcela } from "@/lib/finance";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export function CompromissoForm({ open, onOpenChange, compromisso, parcelas = [], onSaved }: {
  open: boolean; onOpenChange: (o: boolean) => void; compromisso?: Compromisso; parcelas?: Parcela[]; onSaved: (id: string) => void;
}) {
  const c = compromisso;
  const [f, setF] = useState({
    nome: c?.nome ?? "", destinatario: c?.destinatario ?? "", valor_parcela: c ? String(c.valor_parcela) : "",
    total_parcelas: c ? String(c.total_parcelas) : "", dia_vencimento: c ? String(c.dia_vencimento) : "10",
    data_inicio: c?.data_inicio ?? todayISO(), observacoes: c?.observacoes ?? "",
  });
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const valor = Number(f.valor_parcela.replace(",", ".")), total = parseInt(f.total_parcelas), dia = parseInt(f.dia_vencimento);
    if (!(valor > 0) || !(total > 0) || !(dia >= 1 && dia <= 31)) return void toast.error("Confira valor, parcelas e dia de vencimento.");
    setSaving(true);
    try {
      const datas = gerarVencimentos(f.data_inicio, dia, total);
      const row = { nome: f.nome, destinatario: f.destinatario || null, valor_parcela: valor, total_parcelas: total, dia_vencimento: dia, data_inicio: f.data_inicio, data_termino: datas.at(-1)!, observacoes: f.observacoes || null };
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
      }
      toast.success(c ? "Compromisso atualizado" : "Compromisso criado");
      onSaved(id!); onOpenChange(false);
    } catch (err) { toast.error((err as Error).message); } finally { setSaving(false); }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-3xl">
        <SheetHeader><SheetTitle>{c ? "Editar compromisso" : "Novo compromisso"}</SheetTitle></SheetHeader>
        <form onSubmit={save} className="space-y-4 px-4 pb-8">
          <F l="Nome" id="nome"><Input id="nome" required value={f.nome} onChange={set("nome")} placeholder="Ex.: Empréstimo carro" /></F>
          <F l="Para quem se paga" id="dest"><Input id="dest" value={f.destinatario} onChange={set("destinatario")} placeholder="Ex.: Banco X" /></F>
          <div className="grid grid-cols-2 gap-3">
            <F l="Valor da parcela (R$)" id="valor"><Input id="valor" inputMode="decimal" required value={f.valor_parcela} onChange={set("valor_parcela")} placeholder="0,00" /></F>
            <F l="Nº de parcelas" id="tot"><Input id="tot" type="number" min={1} required value={f.total_parcelas} onChange={set("total_parcelas")} /></F>
            <F l="Data de início" id="ini"><Input id="ini" type="date" required value={f.data_inicio} onChange={set("data_inicio")} /></F>
            <F l="Dia de vencimento" id="dia"><Input id="dia" type="number" min={1} max={31} required value={f.dia_vencimento} onChange={set("dia_vencimento")} /></F>
          </div>
          <F l="Observações" id="obs"><Textarea id="obs" value={f.observacoes} onChange={set("observacoes")} /></F>
          {c && <p className="text-xs text-muted-foreground">Parcelas já pagas são mantidas; as demais são recalculadas.</p>}
          <Button type="submit" disabled={saving} className="h-12 w-full rounded-xl">{saving ? "Salvando…" : "Salvar"}</Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
export function F({ l, id, children }: { l: string; id: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label htmlFor={id}>{l}</Label>{children}</div>;
}

import { useState } from "react";
import { toast } from "sonner";
import { CalendarClock, DollarSign, Landmark, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase";
import { registrar } from "@/lib/acoes";
import { toISO, todayISO } from "@/lib/finance";
import { useCategorias, usePerfil, useRefresh } from "@/lib/queries";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const num = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));

/** Next date (today or later) that falls on day `dia`, clamped to the month's last day. */
export function proximoDia(dia: number, hoje = todayISO()) {
  const [a, m, d] = hoje.split("-").map(Number) as [number, number, number];
  const em = (ano: number, mes: number) => toISO(new Date(ano, mes, Math.min(dia, new Date(ano, mes + 1, 0).getDate())));
  return Math.min(dia, new Date(a, m, 0).getDate()) >= d ? em(a, m - 1) : em(a, m);
}

/**
 * Starter questions shown once after the walkthrough (finished or skipped):
 * current balance, monthly income, monthly bills and money already invested. Every question can be skipped.
 */
export function PrimeirosPassos({ onDone }: { onDone: () => void }) {
  const { data: perfil } = usePerfil(); const { data: cats = [] } = useCategorias(); const refresh = useRefresh();
  const [passo, setPasso] = useState(0); const [busy, setBusy] = useState(false);
  const [saldo, setSaldo] = useState(""); const [negativo, setNegativo] = useState(false);
  const [ent, setEnt] = useState({ desc: t("ini.salario"), valor: "", dia: "5" });
  const [comp, setComp] = useState({ desc: "", valor: "", dia: "10", vezes: "" });
  const [comps, setComps] = useState<string[]>([]);
  const [inv, setInv] = useState("");
  const hoje = todayISO();

  const prox = () => (passo >= 3 ? onDone() : setPasso(passo + 1));
  async function rodar(f: () => Promise<void>, avancar = true) {
    setBusy(true);
    try { await f(); refresh(); if (avancar) prox(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  const diaOk = (s: string) => { const n = parseInt(s); return n >= 1 && n <= 31 ? n : null; };

  async function salvarSaldo() {
    const v = num(saldo); if (!(v > 0)) return void toast.error(t("common.valorInvalido"));
    await rodar(async () => {
      // The opening balance is recorded as an already-confirmed movement on today's date.
      if (!negativo) {
        const { data, error } = await supabase.from("entradas").insert({ descricao: t("ini.saldoInicial"), valor: v, data_recebimento: hoje, recorrente: false }).select("id").single();
        if (error) throw error;
        const r = await supabase.from("confirmacoes").insert({ tipo: "entrada", origem_id: (data as { id: string }).id, data: hoje, valor: v }); if (r.error) throw r.error;
      } else {
        const { data, error } = await supabase.from("avulsos").insert({ descricao: t("ini.saldoInicial"), valor: v, data: hoje, categoria_id: null }).select("id").single();
        if (error) throw error;
        const r = await supabase.from("confirmacoes").insert({ tipo: "saida", origem_id: (data as { id: string }).id, data: hoje, valor: v }); if (r.error) throw r.error;
      }
    });
  }
  async function salvarEntrada() {
    const v = num(ent.valor), d = diaOk(ent.dia); if (!(v > 0) || !d || !ent.desc.trim()) return void toast.error(t("comp.confira"));
    await rodar(() => registrar({ tipo: "ent", descricao: ent.desc.trim(), valor: v, data: proximoDia(d, hoje), vezes: null }, cats));
  }
  async function salvarComp() {
    const v = num(comp.valor), d = diaOk(comp.dia), n = comp.vezes.trim() ? parseInt(comp.vezes) : null;
    if (!(v > 0) || !d || !comp.desc.trim() || (n !== null && !(n >= 1 && n <= 999))) return void toast.error(t("comp.confira"));
    await rodar(async () => {
      await registrar({ tipo: "comp", descricao: comp.desc.trim(), valor: v, data: proximoDia(d, hoje), vezes: n }, cats);
      setComps([...comps, comp.desc.trim()]); setComp({ desc: "", valor: "", dia: "10", vezes: "" }); toast.success(t("comp.criado"));
    }, false);
  }
  async function salvarInv() {
    const v = num(inv); if (!(v >= 0) || !perfil) return void toast.error(t("common.valorInvalido"));
    await rodar(async () => { const { error } = await supabase.from("perfis").update({ investimentos: v }).eq("user_id", perfil.user_id); if (error) throw error; });
  }

  const P = [
    { icon: Wallet, t: t("ini.p0"), d: t("ini.d0") }, { icon: Landmark, t: t("ini.p1"), d: t("ini.d1") },
    { icon: CalendarClock, t: t("ini.p2"), d: t("ini.d2") }, { icon: DollarSign, t: t("ini.p3"), d: t("ini.d3") },
  ][passo]!;
  const lbl = "text-xs font-medium text-muted-foreground";

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/55 p-4 pb-safe sm:items-center" role="dialog" aria-modal="true" aria-labelledby="ini-t">
      <div key={passo} className="mb-4 w-full max-w-md rounded-3xl bg-card p-5 text-card-foreground shadow-2xl animate-in fade-in-0 slide-in-from-bottom-4 duration-300">
        <div className="flex items-center justify-between">
          <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"><P.icon className="size-6" /></span>
          <span className="text-xs text-muted-foreground">{t("ini.passo", { n: passo + 1 })}</span>
        </div>
        <h2 id="ini-t" className="mt-3 text-lg font-bold">{P.t}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{P.d}</p>

        <div className="mt-4 space-y-3">
          {passo === 0 && <>
            <div className="grid grid-cols-2 gap-2">
              {[false, true].map((n) => <button key={String(n)} type="button" onClick={() => setNegativo(n)} className={cn("rounded-xl border py-2 text-sm", negativo === n && "border-primary bg-accent font-medium")}>{t(n ? "ini.negativo" : "ini.positivo")}</button>)}
            </div>
            <Input autoFocus inputMode="decimal" placeholder="0,00" value={saldo} onChange={(e) => setSaldo(e.target.value)} aria-label={t("common.valor")} />
          </>}
          {passo === 1 && <>
            <div><p className={lbl}>{t("common.descricao")}</p><Input value={ent.desc} onChange={(e) => setEnt({ ...ent, desc: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><p className={lbl}>{t("common.valor")}</p><Input inputMode="decimal" placeholder="0,00" value={ent.valor} onChange={(e) => setEnt({ ...ent, valor: e.target.value })} /></div>
              <div><p className={lbl}>{t("ini.diaReceb")}</p><Input type="number" min={1} max={31} value={ent.dia} onChange={(e) => setEnt({ ...ent, dia: e.target.value })} /></div>
            </div>
          </>}
          {passo === 2 && <>
            {comps.length > 0 && <p className="rounded-xl bg-income/10 px-3 py-2 text-xs text-income">✓ {comps.join(", ")}</p>}
            <div><p className={lbl}>{t("common.nome")}</p><Input value={comp.desc} placeholder={t("comp.nomeEx")} onChange={(e) => setComp({ ...comp, desc: e.target.value })} /></div>
            <div className="grid grid-cols-3 gap-2">
              <div><p className={lbl}>{t("ini.valorCurto")}</p><Input inputMode="decimal" placeholder="0,00" value={comp.valor} onChange={(e) => setComp({ ...comp, valor: e.target.value })} /></div>
              <div><p className={lbl}>{t("ini.dia")}</p><Input type="number" min={1} max={31} value={comp.dia} onChange={(e) => setComp({ ...comp, dia: e.target.value })} /></div>
              <div><p className={lbl}>{t("ini.parcelas")}</p><Input type="number" min={1} max={999} placeholder="∞" value={comp.vezes} onChange={(e) => setComp({ ...comp, vezes: e.target.value })} /></div>
            </div>
            <p className="text-[11px] text-muted-foreground">{t("ini.semFimDica")}</p>
          </>}
          {passo === 3 && <Input autoFocus inputMode="decimal" placeholder="0,00" value={inv} onChange={(e) => setInv(e.target.value)} aria-label={t("common.valor")} />}
        </div>

        <div className="mt-5 flex items-center gap-2">
          <Button variant="ghost" disabled={busy} onClick={prox}>{passo === 2 && comps.length ? t("tour.proximo") : t("tour.pular")}</Button>
          {passo === 2 && <Button variant="outline" className="ml-auto rounded-xl" disabled={busy} onClick={salvarComp}>{t(comps.length ? "ini.addOutro" : "ini.add")}</Button>}
          {passo !== 2 && <Button className="ml-auto rounded-xl" disabled={busy} onClick={[salvarSaldo, salvarEntrada, salvarComp, salvarInv][passo]}>{passo === 3 ? t("ini.concluir") : t("common.salvar")}</Button>}
        </div>
      </div>
    </div>
  );
}

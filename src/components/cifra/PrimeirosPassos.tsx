import { useState } from "react";
import { MoneyInput } from "@/components/cifra/MoneyInput";
import { lerValor, paraValor } from "@/lib/valor";
import { toast } from "sonner";
import { LifeBuoy, CalendarCheck, CalendarClock, Car, DollarSign, HeartPulse, Landmark, Pill, ShoppingCart, TreePalm, UtensilsCrossed, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase";
import { registrar } from "@/lib/acoes";
import { salvarBeneficio } from "@/lib/acoes";
import { formatBRL, toISO, todayISO } from "@/lib/finance";
import { ajusteParaSaldo, CATS_DIARIO, isoParaNum, totalMensal, valorDiario, type CatDiario } from "@/lib/diario";
import { useCategorias, usePerfil, useRefresh } from "@/lib/queries";
import { t, type Key } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const num = (s: string) => lerValor(s);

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
// Steps: 0 balance · 1 income · 2 bills · 3–8 one everyday category each · 9 daily budget summary · 10 emergency fund · 11 vouchers · 12 invested.
const CAT_ICON: Record<CatDiario, typeof Wallet> = { mercado: ShoppingCart, lazer: TreePalm, medicamentos: Pill, saude: HeartPulse, delivery: UtensilsCrossed, transporte: Car };
const PRIMEIRO_CAT = 3, RESUMO = PRIMEIRO_CAT + CATS_DIARIO.length, RESERVA = RESUMO + 1, VALE = RESUMO + 2, ULTIMO = RESUMO + 3;

export function PrimeirosPassos({ onDone, soDiario = false }: { onDone: () => void; soDiario?: boolean }) {
  const { data: perfil } = usePerfil(); const { data: cats = [] } = useCategorias(); const refresh = useRefresh();
  const [passo, setPasso] = useState(soDiario ? PRIMEIRO_CAT : 0); const [busy, setBusy] = useState(false);
  const [saldo, setSaldo] = useState(""); const [negativo, setNegativo] = useState(false);
  const [ent, setEnt] = useState({ desc: t("ini.salario"), valor: "", dia: "5" });
  const [comp, setComp] = useState({ desc: "", valor: "", dia: "10", vezes: "" });
  const [comps, setComps] = useState<string[]>([]);
  const [inv, setInv] = useState("");
  const [res, setRes] = useState({ tenho: "", mes: "" });
  const [vale, setVale] = useState({ tipo: "VR", bandeira: "", valor: "", dia: "27" });
  const g0 = perfil?.gastos_mensais ?? {};
  const [cat, setCat] = useState<Record<string, string>>(() => Object.fromEntries(CATS_DIARIO.map((k) => [k, g0[k] ? paraValor(Number(g0[k])) : ""])));
  const hoje = todayISO();

  const fim = soDiario ? RESUMO : ULTIMO;
  const prox = () => (passo >= fim ? onDone() : setPasso(passo + 1));
  async function rodar(f: () => Promise<void>, avancar = true) {
    setBusy(true);
    try { await f(); refresh(); if (avancar) prox(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  const diaOk = (s: string) => { const n = parseInt(s); return n >= 1 && n <= 31 ? n : null; };

  async function salvarSaldo() {
    const v = num(saldo); if (!(v >= 0) || saldo.trim() === "" || !perfil) return void toast.error(t("common.valorInvalido"));
    await rodar(async () => {
      // The opening balance is a manual adjustment: the balance becomes this amount, with no income or outflow in any month.
      const { data: cs, error: e1 } = await supabase.from("confirmacoes").select("tipo,valor"); if (e1) throw e1;
      const g = perfil.gastos_mensais ?? {};
      const _ajuste = ajusteParaSaldo(negativo ? -v : v, (cs ?? []) as { tipo: "entrada" | "saida"; valor: number }[], g, hoje);
      const { error } = await supabase.from("perfis").update({ gastos_mensais: { ...g, _ajuste } }).eq("user_id", perfil.user_id); if (error) throw error;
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
  const gastos = Object.fromEntries(CATS_DIARIO.map((k) => [k, Math.max(0, num(cat[k] || "0") || 0)]));
  async function salvarDiario() {
    if (!perfil) return;
    await rodar(async () => {
      // Keep the days already confirmed; the budget starts counting today (or keeps its original start).
      const antigo = perfil.gastos_mensais ?? {};
      const dias = Object.fromEntries(Object.entries(antigo).filter(([k]) => k.startsWith("d:")));
      const extras = Object.fromEntries(Object.entries(antigo).filter(([k]) => k.startsWith("_")));
      const novo = { ...extras, ...dias, ...gastos, _inicio: Number(antigo["_inicio"] ?? isoParaNum(hoje)) };
      const { error } = await supabase.from("perfis").update({ gastos_mensais: novo }).eq("user_id", perfil.user_id); if (error) throw error;
    });
  }
  async function salvarReserva() {
    const g = res.tenho.trim() ? num(res.tenho) : 0, m = res.mes.trim() ? num(res.mes) : null;
    if (!(g >= 0) || (m !== null && !(m >= 0))) return void toast.error(t("common.valorInvalido"));
    // Goal starts at 6 months of the daily budget; it can be refined on the Reserves screen with the fixed bills.
    await rodar(async () => {
      const { error } = await supabase.from("reservas").insert({ nome: t("h.emerg"), meta: Math.round(totalMensal(gastos) * 6 * 100) / 100, guardado: g, sugestao_mensal: m });
      if (error) throw error;
    });
  }
  async function salvarVale() {
    const v = vale.valor.trim() ? num(vale.valor) : 0, d = parseInt(vale.dia);
    if (!perfil || !(v >= 0) || !(d >= 1 && d <= 31)) return void toast.error(t("comp.confira"));
    await rodar(() => salvarBeneficio(perfil, { nome: vale.bandeira.trim() ? `${vale.tipo} · ${vale.bandeira.trim()}` : vale.tipo, valor: v, dia: d }));
  }
  async function salvarInv() {
    const v = inv.trim() ? num(inv) : 0; if (!(v >= 0) || !perfil) return void toast.error(t("common.valorInvalido"));
    await rodar(async () => { const { error } = await supabase.from("perfis").update({ investimentos: v }).eq("user_id", perfil.user_id); if (error) throw error; });
  }

  const ck = passo >= PRIMEIRO_CAT && passo < RESUMO ? CATS_DIARIO[passo - PRIMEIRO_CAT]! : null;
  const P = ck ? { icon: CAT_ICON[ck], t: t(`ini.cat.${ck}` as Key), d: t("ini.catD") }
    : passo === RESUMO ? { icon: CalendarCheck, t: t("ini.pDiario"), d: t("ini.dDiario") }
    : passo === RESERVA ? { icon: LifeBuoy, t: t("ini.pReserva"), d: t("ini.dReserva") }
    : passo === VALE ? { icon: UtensilsCrossed, t: t("ini.pVale"), d: t("ini.dVale") }
    : [{ icon: Wallet, t: t("ini.p0"), d: t("ini.d0") }, { icon: Landmark, t: t("ini.p1"), d: t("ini.d1") },
       { icon: CalendarClock, t: t("ini.p2"), d: t("ini.d2") }][passo] ?? { icon: DollarSign, t: t("ini.p3"), d: t("ini.d3") };
  const total = totalMensal(gastos); const porDia = valorDiario(gastos, hoje);
  const lbl = "text-xs font-medium text-muted-foreground";

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/55 p-4 pb-safe sm:items-center" role="dialog" aria-modal="true" aria-labelledby="ini-t">
      <div key={passo} className="mb-4 w-full max-w-md rounded-3xl bg-card p-5 text-card-foreground shadow-2xl animate-in fade-in-0 slide-in-from-bottom-4 duration-300">
        <div className="flex items-center justify-between">
          <span className={cn("grid place-items-center rounded-2xl bg-primary/10 text-primary", ck ? "size-16" : "size-12")}><P.icon className={ck ? "size-8" : "size-6"} /></span>
          <span className="text-xs text-muted-foreground">{t("ini.passo", { n: passo + 1 - (soDiario ? PRIMEIRO_CAT : 0), t: fim + 1 - (soDiario ? PRIMEIRO_CAT : 0) })}</span>
        </div>
        <h2 id="ini-t" className="mt-3 text-lg font-bold">{P.t}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{P.d}</p>

        <div className="mt-4 space-y-3">
          {passo === 0 && <>
            <div className="grid grid-cols-2 gap-2">
              {[false, true].map((n) => <button key={String(n)} type="button" onClick={() => setNegativo(n)} className={cn("rounded-xl border py-2 text-sm", negativo === n && "border-primary bg-accent font-medium")}>{t(n ? "ini.negativo" : "ini.positivo")}</button>)}
            </div>
            <MoneyInput autoFocus  placeholder="0,00" value={saldo} onChange={(e) => setSaldo(e.target.value)} aria-label={t("common.valor")} />
          </>}
          {passo === 1 && <>
            <div><p className={lbl}>{t("common.descricao")}</p><Input value={ent.desc} onChange={(e) => setEnt({ ...ent, desc: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><p className={lbl}>{t("common.valor")}</p><MoneyInput placeholder="0,00" value={ent.valor} onChange={(e) => setEnt({ ...ent, valor: e.target.value })} /></div>
              <div><p className={lbl}>{t("ini.diaReceb")}</p><Input type="number" min={1} max={31} value={ent.dia} onChange={(e) => setEnt({ ...ent, dia: e.target.value })} /></div>
            </div>
          </>}
          {passo === 2 && <>
            {comps.length > 0 && <p className="rounded-xl bg-income/10 px-3 py-2 text-xs text-income">✓ {comps.join(", ")}</p>}
            <div><p className={lbl}>{t("common.nome")}</p><Input value={comp.desc} placeholder={t("comp.nomeEx")} onChange={(e) => setComp({ ...comp, desc: e.target.value })} /></div>
            <div className="grid grid-cols-3 gap-2">
              <div><p className={lbl}>{t("ini.valorCurto")}</p><MoneyInput placeholder="0,00" value={comp.valor} onChange={(e) => setComp({ ...comp, valor: e.target.value })} /></div>
              <div><p className={lbl}>{t("ini.dia")}</p><Input type="number" min={1} max={31} value={comp.dia} onChange={(e) => setComp({ ...comp, dia: e.target.value })} /></div>
              <div><p className={lbl}>{t("ini.parcelasFaltam")}</p><Input type="number" min={1} max={999} placeholder="∞" value={comp.vezes} onChange={(e) => setComp({ ...comp, vezes: e.target.value })} /></div>
            </div>
            <p className="text-[11px] text-muted-foreground">{t("ini.semFimDica")}</p>
          </>}
          {ck && <MoneyInput key={ck} autoFocus placeholder="0,00" value={cat[ck]} onChange={(e) => setCat({ ...cat, [ck]: e.target.value })} aria-label={t("common.valor")} />}
          {passo === RESUMO && <div className="space-y-1 rounded-2xl bg-muted p-4 text-sm">
            {CATS_DIARIO.filter((k) => gastos[k]! > 0).map((k) => <p key={k} className="flex justify-between"><span>{t(`ini.catN.${k}` as Key)}</span><span className="tabular-nums">{formatBRL(gastos[k]!)}</span></p>)}
            <p className="flex justify-between border-t pt-1 font-semibold"><span>{t("ini.porMes")}</span><span className="tabular-nums">{formatBRL(total)}</span></p>
            <p className="flex items-baseline justify-between pt-2 text-base font-bold text-primary"><span>{t("ini.porDia")}</span><span className="text-2xl tabular-nums">{formatBRL(porDia)}</span></p>
          </div>}
          {passo === RESERVA && <div className="grid grid-cols-2 gap-2">
            <div><p className={lbl}>{t("res.jaTenho")}</p><MoneyInput autoFocus value={res.tenho} onChange={(e) => setRes({ ...res, tenho: e.target.value })} /></div>
            <div><p className={lbl}>{t("ini.porMesSeparar")}</p><MoneyInput value={res.mes} onChange={(e) => setRes({ ...res, mes: e.target.value })} /></div>
          </div>}
          {passo === VALE && <>
            <div className="grid grid-cols-2 gap-2">{(["VR", "VA"] as const).map((x) => <button key={x} type="button" onClick={() => setVale({ ...vale, tipo: x })} className={cn("rounded-xl border py-2 text-sm", vale.tipo === x && "border-primary bg-accent font-medium")}>{t(x === "VR" ? "vr.vr" : "vr.va")}</button>)}</div>
            <div><p className={lbl}>{t("vr.bandeira")}</p><Input value={vale.bandeira} placeholder={t("vr.bandeiraEx")} onChange={(e) => setVale({ ...vale, bandeira: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><p className={lbl}>{t("vr.valorMes")}</p><MoneyInput value={vale.valor} onChange={(e) => setVale({ ...vale, valor: e.target.value })} /></div>
              <div><p className={lbl}>{t("vr.dia")}</p><Input type="number" min={1} max={31} value={vale.dia} onChange={(e) => setVale({ ...vale, dia: e.target.value })} /></div>
            </div>
          </>}
          {passo === ULTIMO && <MoneyInput autoFocus  placeholder="0,00" value={inv} onChange={(e) => setInv(e.target.value)} aria-label={t("common.valor")} />}
        </div>

        <div className="mt-5 flex items-center gap-2">
          <Button variant="ghost" disabled={busy} onClick={() => { if (ck) setCat({ ...cat, [ck]: "" }); prox(); }}>{ck ? t("ini.naoGasto") : passo === 2 && comps.length ? t("tour.proximo") : t("tour.pular")}</Button>
          {passo === 2 && <Button variant="outline" className="ml-auto rounded-xl" disabled={busy} onClick={salvarComp}>{t(comps.length ? "ini.addOutro" : "ini.add")}</Button>}
          {ck && <Button className="ml-auto rounded-xl" disabled={busy} onClick={prox}>{t("tour.proximo")}</Button>}
          {passo === RESUMO && <Button className="ml-auto rounded-xl" disabled={busy || total <= 0} onClick={salvarDiario}>{t("ini.usarDiario")}</Button>}
          {passo < 2 && <Button className="ml-auto rounded-xl" disabled={busy} onClick={[salvarSaldo, salvarEntrada][passo]}>{t("common.salvar")}</Button>}
          {passo === RESERVA && <Button className="ml-auto rounded-xl" disabled={busy} onClick={salvarReserva}>{t("common.salvar")}</Button>}
          {passo === VALE && <Button className="ml-auto rounded-xl" disabled={busy} onClick={salvarVale}>{t("common.salvar")}</Button>}
          {passo === ULTIMO && <Button className="ml-auto rounded-xl" disabled={busy} onClick={salvarInv}>{t("ini.concluir")}</Button>}
        </div>
      </div>
    </div>
  );
}

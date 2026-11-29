import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/cifra/AppShell";
import { MovList } from "@/components/cifra/Items";
import { useCompromissos, useEntradas, useParcelas } from "@/lib/queries";
import { movimentosDoDia } from "@/lib/movimentos";
import { addDaysISO, formatBRL, formatLongDate, todayISO } from "@/lib/finance";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Hoje · Cifra App" }, { name: "description", content: "Resumo financeiro do dia: entradas, saídas e vencimentos." }, { property: "og:title", content: "Hoje · Cifra App" }, { property: "og:description", content: "Resumo financeiro do dia." }] }),
  component: Hoje,
});

function Hoje() {
  const { data: parcelas = [] } = useParcelas(); const { data: comps = [] } = useCompromissos(); const { data: entradas = [] } = useEntradas();
  const hoje = todayISO();
  const doDia = movimentosDoDia(hoje, parcelas, comps, entradas);
  const ent = doDia.filter((m) => m.tipo === "in").reduce((s, m) => s + m.valor, 0);
  const sai = doDia.filter((m) => m.tipo === "out" && m.situacao !== "paga").reduce((s, m) => s + m.valor, 0);
  const saldo = ent - sai;
  const proximos = Array.from({ length: 7 }, (_, i) => movimentosDoDia(addDaysISO(hoje, i + 1), parcelas, comps, entradas)).flat();
  const atrasadas = parcelas.filter((p) => p.situacao !== "paga" && p.vencimento < hoje && !comps.find((c) => c.id === p.compromisso_id)?.encerrado).length;

  return (
    <>
      <PageHeader title="Hoje" subtitle={formatLongDate(new Date())} />
      <div className="-mt-5 space-y-4 px-4">
        <section className="card-soft grid grid-cols-3 divide-x p-4 text-center">
          <Stat l="Entradas" v={`+ ${formatBRL(ent)}`} c="text-income" />
          <Stat l="Saídas" v={`− ${formatBRL(sai)}`} c="text-expense" />
          <Stat l="Saldo" v={`${saldo < 0 ? "−" : "+"} ${formatBRL(Math.abs(saldo))}`} c="text-foreground" />
        </section>
        {atrasadas > 0 && (
          <Link to="/compromissos" className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm font-medium text-warning">
            ⚠ {atrasadas} parcela{atrasadas > 1 ? "s" : ""} atrasada{atrasadas > 1 ? "s" : ""}
          </Link>
        )}
        <Section title="Vence hoje"><MovList items={doDia.filter((m) => m.tipo === "out")} empty="Nenhum compromisso vence hoje." /></Section>
        <Section title="Entradas de hoje" action={<Link to="/entradas" className="inline-flex items-center gap-1 text-sm font-semibold text-primary"><Plus className="size-4" />Entradas</Link>}>
          <MovList items={doDia.filter((m) => m.tipo === "in")} empty="Nenhuma entrada prevista hoje." />
        </Section>
        <Section title="Próximos 7 dias"><MovList items={proximos} empty="Nada previsto nos próximos dias." showDate /></Section>
      </div>
    </>
  );
}
function Stat({ l, v, c }: { l: string; v: string; c: string }) {
  return <div className="px-1"><p className="text-xs text-muted-foreground">{l}</p><p className={cn("mt-1 text-sm font-bold tabular-nums", c)}>{v}</p></div>;
}
export function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return <section className="card-soft px-4 pt-4 pb-1"><div className="mb-1 flex items-center justify-between"><h2 className="font-semibold">{title}</h2>{action}</div>{children}</section>;
}

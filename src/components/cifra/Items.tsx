import { ArrowDownLeft, ArrowUpRight, CheckCircle2, AlertTriangle, Clock } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { formatSigned, formatDate, type Situacao } from "@/lib/finance";
import { cn } from "@/lib/utils";

export function Money({ v, dir, className }: { v: number; dir: "in" | "out"; className?: string }) {
  return <span className={cn("font-semibold tabular-nums", dir === "in" ? "text-income" : "text-expense", className)}>{formatSigned(v, dir)}</span>;
}

export function StatusBadge({ s }: { s: Situacao }) {
  const map = {
    paga: { l: "Paga", I: CheckCircle2, c: "bg-mint text-mint-foreground" },
    pendente: { l: "Pendente", I: Clock, c: "bg-muted text-muted-foreground" },
    atrasada: { l: "Atrasada", I: AlertTriangle, c: "bg-warning/15 text-warning" },
  }[s];
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", map.c)}><map.I className="size-3.5" />{map.l}</span>;
}

export type Mov = { key: string; tipo: "in" | "out"; titulo: string; sub?: string | undefined; valor: number; data: string; situacao?: Situacao | undefined; compromissoId?: string | undefined };

export function MovRow({ m, showDate }: { m: Mov; showDate?: boolean | undefined }) {
  const Icon = m.tipo === "in" ? ArrowDownLeft : ArrowUpRight;
  const inner = (
    <div className="flex items-center gap-3 py-3">
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", m.tipo === "in" ? "bg-income/10 text-income" : "bg-expense/10 text-expense")}>
        <Icon className="size-5" strokeWidth={1.75} aria-label={m.tipo === "in" ? "Entrada" : "Saída"} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{m.titulo}</p>
        <p className="truncate text-xs text-muted-foreground">{[showDate ? formatDate(m.data) : null, m.sub].filter(Boolean).join(" · ")}</p>
      </div>
      <div className="flex flex-col items-end gap-1">
        <Money v={m.valor} dir={m.tipo} />
        {m.situacao && <StatusBadge s={m.situacao} />}
      </div>
    </div>
  );
  return m.compromissoId ? <Link to="/compromissos/$id" params={{ id: m.compromissoId }} className="block">{inner}</Link> : inner;
}

export function MovList({ items, empty, showDate }: { items: Mov[]; empty: string; showDate?: boolean | undefined }) {
  if (!items.length) return <p className="py-4 text-center text-sm text-muted-foreground">{empty}</p>;
  return <div className="divide-y">{items.map((m) => <MovRow key={m.key} m={m} showDate={showDate} />)}</div>;
}

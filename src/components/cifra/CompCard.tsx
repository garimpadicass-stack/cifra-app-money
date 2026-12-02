import { Link } from "@tanstack/react-router";
import { Progress } from "@/components/ui/progress";
import { formatBRL, formatDate, resumoCompromisso, situacaoEfetiva, type Compromisso, type Parcela } from "@/lib/finance";
import { t } from "@/lib/i18n";

export function CompCard({ c, parcelas }: { c: Compromisso; parcelas: Parcela[] }) {
  const ps = parcelas.filter((p) => p.compromisso_id === c.id); const r = resumoCompromisso(ps);
  const atras = ps.filter((p) => situacaoEfetiva(p) === "atrasada").length;
  return (
    <Link to="/compromissos/$id" params={{ id: c.id }} className="card-soft block p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><p className="truncate font-semibold">{c.nome}{c.encerrado && <span className="ml-2 text-xs font-normal text-muted-foreground">{t("comp.encerrado")}</span>}</p>
          <p className="truncate text-sm text-muted-foreground">{t("comp.dia", { d: c.dia_vencimento })}{c.destinatario ? ` · ${c.destinatario}` : ""}</p></div>
        <p className="font-semibold tabular-nums text-expense">− {formatBRL(c.valor_parcela)}</p>
      </div>
      <Progress value={r.pct * 100} className="mt-3 h-2" aria-label={t("comp.pagasDe", { p: r.pagas, t: ps.length })} />
      <div className="mt-2 flex justify-between gap-2 text-xs text-muted-foreground">
        <span>{t("comp.pagasDe", { p: r.pagas, t: ps.length })}{atras ? <span className="font-semibold text-warning"> · ⚠ {atras} {t("status.atrasada").toLowerCase()}</span> : null}</span>
        <span>{formatDate(c.data_termino)}</span>
      </div>
    </Link>
  );
}

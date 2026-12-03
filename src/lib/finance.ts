export type Compromisso = {
  id: string; nome: string; destinatario: string | null; valor_parcela: number;
  total_parcelas: number; dia_vencimento: number; data_inicio: string; data_termino: string | null;
  observacoes: string | null; encerrado: boolean; topico_id?: string | null; criado_em?: string;
};
export type Situacao = "pendente" | "paga" | "atrasada";
export type Parcela = {
  id: string; compromisso_id: string; numero: number; vencimento: string; valor: number;
  situacao: Situacao; data_pagamento: string | null;
};
export type Entrada = { id: string; descricao: string; valor: number; data_recebimento: string; recorrente: boolean };
export type Comprovante = { id: string; parcela_id: string; arquivo_path: string; nome_arquivo: string; enviado_em: string };
export type Perfil = { user_id: string; apelido: string; data_nascimento: string; idioma: string; gastos_mensais: Record<string, number> | null; categorias_iniciadas: boolean; investimentos?: number | null };
export type Confirmacao = { id: string; tipo: "entrada" | "saida"; origem_id: string; data: string; valor: number };
export type Topico = { id: string; nome: string };
export type Categoria = { id: string; nome: string | null; chave: string | null };
export type Gasto = { id: string; valor: number; data: string; categoria_id: string | null; descricao: string | null };
export type Avulso = { id: string; descricao: string; valor: number; data: string; categoria_id: string | null };
export type Reserva = { id: string; nome: string; meta: number; guardado: number; sugestao_mensal: number | null };
export type ComprovanteOld = { id: string; parcela_id: string; arquivo_path: string; nome_arquivo: string; enviado_em: string };

const pad = (n: number) => String(n).padStart(2, "0");
export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromISO = (s: string) => { const [y, m, d] = s.slice(0, 10).split("-").map(Number); return new Date(y!, m! - 1, d!); };
export const todayISO = () => toISO(new Date());
export const addDaysISO = (iso: string, n: number) => { const d = fromISO(iso); d.setDate(d.getDate() + n); return toISO(d); };

import { getLocale } from "./locale";
export const formatBRL = (v: number) => new Intl.NumberFormat(getLocale(), { style: "currency", currency: "BRL" }).format(Number(v) || 0);
export const formatSigned = (v: number, dir: "in" | "out") => `${dir === "in" ? "+" : "−"} ${formatBRL(Math.abs(v))}`;
export const formatDate = (iso: string | null) => iso ? fromISO(iso).toLocaleDateString(getLocale()) : "—";
export const formatLongDate = (d: Date) => d.toLocaleDateString(getLocale(), { weekday: "long", day: "numeric", month: "long" });

/** A pending installment due before today is shown as overdue. */
export function situacaoEfetiva(p: Pick<Parcela, "situacao" | "vencimento">, hoje = todayISO()): Situacao {
  if (p.situacao === "paga") return "paga";
  if (p.vencimento < hoje) return "atrasada";
  return p.situacao === "atrasada" ? "atrasada" : "pendente";
}

/** Generates due dates: first due on dia_vencimento on/after data_inicio, then monthly; clamps to month end. */
export function gerarVencimentos(dataInicio: string, diaVencimento: number, total: number): string[] {
  const ini = fromISO(dataInicio);
  let y = ini.getFullYear(), m = ini.getMonth();
  const lastDay = (yy: number, mm: number) => new Date(yy, mm + 1, 0).getDate();
  if (ini.getDate() > Math.min(diaVencimento, lastDay(y, m))) { m++; }
  const out: string[] = [];
  for (let i = 0; i < total; i++) {
    const yy = y + Math.floor((m + i) / 12), mm = (m + i) % 12;
    out.push(toISO(new Date(yy, mm, Math.min(diaVencimento, lastDay(yy, mm)))));
  }
  return out;
}

/** Returns true when an income lands on the given day (recurring repeats monthly from its first date). */
export function entradaNoDia(e: Entrada, iso: string): boolean {
  if (!e.recorrente) return e.data_recebimento === iso;
  if (iso < e.data_recebimento) return false;
  const base = fromISO(e.data_recebimento), d = fromISO(iso);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return d.getDate() === Math.min(base.getDate(), last);
}

export function resumoCompromisso(parcelas: Parcela[]) {
  const pagas = parcelas.filter((p) => p.situacao === "paga");
  const totalPago = pagas.reduce((s, p) => s + Number(p.valor), 0);
  const total = parcelas.reduce((s, p) => s + Number(p.valor), 0);
  return { pagas: pagas.length, faltam: parcelas.length - pagas.length, totalPago, totalFalta: total - totalPago, pct: parcelas.length ? pagas.length / parcelas.length : 0 };
}

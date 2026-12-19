/**
 * Money typing like a bank app: digits fill from the cents, so typing 9 shows 0,09, then 90 shows 0,90,
 * then 900 shows 9,00 and 90100 shows 901,00. The comma is always there.
 */
export function mascaraValor(digitado: string): string {
  const dig = digitado.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  if (!dig) return "";
  return paraValor(Number(dig) / 100);
}
/** 1234.5 → "1.234,50" */
export const paraValor = (n: number) =>
  new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0);
/** "1.234,50" (or "1234,5") → 1234.5; empty or invalid → NaN */
export function lerValor(s: string): number {
  const t = s.trim(); if (!t) return NaN;
  return Number(t.replace(/\./g, "").replace(",", "."));
}

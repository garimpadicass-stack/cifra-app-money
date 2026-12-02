import { t, type Key } from "./i18n";
import { useCompromissos, useParcelas, usePerfil } from "./queries";
import { fixosDoMes, metaDiaria, diasNoMes } from "./rules";
import type { Categoria } from "./finance";

export const QUIZ = ["mercado", "lazer", "transporte", "comida_rua", "outros"] as const;
export const nomeCategoria = (c: Categoria | undefined) => !c ? t("cat.sem") : c.chave ? t(`cat.${c.chave}` as Key) : (c.nome ?? "");

/** Daily goal for the current month, or null when the questions were never answered. */
export function useMetaDiaria() {
  const { data: perfil } = usePerfil(); const { data: parcelas = [] } = useParcelas(); const { data: comps = [] } = useCompromissos();
  const d = new Date(); const fixos = fixosDoMes(parcelas, comps, d.getFullYear(), d.getMonth());
  const g = perfil?.gastos_mensais;
  if (!g) return { meta: null as number | null, fixos, soma: 0 };
  const soma = Object.values(g).reduce((s, v) => s + Number(v || 0), 0);
  return { meta: metaDiaria(soma, fixos, diasNoMes(d.getFullYear(), d.getMonth())), fixos, soma };
}

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { Avulso, Categoria, Confirmacao, Compromisso, Comprovante, Entrada, Gasto, Parcela, Perfil, Reserva, Topico } from "./finance";

async function q<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p; if (error) throw new Error(error.message); return (data ?? []) as T;
}
export const useCompromissos = () => useQuery({ queryKey: ["compromissos"], queryFn: () => q<Compromisso[]>(supabase.from("compromissos").select("*").order("criado_em", { ascending: false })) });
export const useParcelas = () => useQuery({ queryKey: ["parcelas"], queryFn: () => q<Parcela[]>(supabase.from("parcelas").select("*").order("vencimento")) });
export const useEntradas = () => useQuery({ queryKey: ["entradas"], queryFn: () => q<Entrada[]>(supabase.from("entradas").select("*").order("data_recebimento", { ascending: false })) });
export const useComprovantes = () => useQuery({ queryKey: ["comprovantes"], queryFn: () => q<Comprovante[]>(supabase.from("comprovantes").select("*").order("enviado_em", { ascending: false })) });
export const useTopicos = () => useQuery({ queryKey: ["topicos"], queryFn: () => q<Topico[]>(supabase.from("topicos").select("id,nome").order("criado_em")) });
export const useCategorias = () => useQuery({ queryKey: ["categorias"], queryFn: () => q<Categoria[]>(supabase.from("categorias").select("id,nome,chave").order("criado_em")) });
export const useGastos = () => useQuery({ queryKey: ["gastos"], queryFn: () => q<Gasto[]>(supabase.from("gastos_diarios").select("*").order("data", { ascending: false })) });
export const useAvulsos = () => useQuery({ queryKey: ["avulsos"], queryFn: () => q<Avulso[]>(supabase.from("avulsos").select("*").order("data", { ascending: false })) });
export const useReservas = () => useQuery({ queryKey: ["reservas"], queryFn: () => q<Reserva[]>(supabase.from("reservas").select("*").order("criado_em")) });
export const usePerfil = () => useQuery({ queryKey: ["perfil"], queryFn: async () => {
  const { data, error } = await supabase.from("perfis").select("*").maybeSingle();
  if (error) throw new Error(error.message); return data as Perfil | null;
} });
export const useConfirmacoes = () => useQuery({ queryKey: ["confirmacoes"], queryFn: () => q<Confirmacao[]>(supabase.from("confirmacoes").select("*")) });
export function useRefresh() { const qc = useQueryClient(); return () => qc.invalidateQueries(); }
export const SUGESTOES = ["mercado", "lazer", "transporte", "alimentacao", "saude", "casa", "outros"] as const;

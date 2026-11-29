import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { Compromisso, Entrada, Parcela, Comprovante } from "./finance";

async function q<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p; if (error) throw new Error(error.message); return (data ?? []) as T;
}
export const useCompromissos = () => useQuery({ queryKey: ["compromissos"], queryFn: () => q<Compromisso[]>(supabase.from("compromissos").select("*").order("criado_em", { ascending: false })) });
export const useParcelas = () => useQuery({ queryKey: ["parcelas"], queryFn: () => q<Parcela[]>(supabase.from("parcelas").select("*").order("vencimento")) });
export const useEntradas = () => useQuery({ queryKey: ["entradas"], queryFn: () => q<Entrada[]>(supabase.from("entradas").select("*").order("data_recebimento", { ascending: false })) });
export const useComprovantes = () => useQuery({ queryKey: ["comprovantes"], queryFn: () => q<Comprovante[]>(supabase.from("comprovantes").select("*").order("enviado_em", { ascending: false })) });
export function useRefresh() { const qc = useQueryClient(); return () => qc.invalidateQueries(); }

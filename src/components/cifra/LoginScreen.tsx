import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginScreen() {
  const [modo, setModo] = useState<"entrar" | "criar">("entrar");
  const [email, setEmail] = useState(""); const [senha, setSenha] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true);
    const { data, error } = modo === "entrar"
      ? await supabase.auth.signInWithPassword({ email, password: senha })
      : await supabase.auth.signUp({ email, password: senha, options: { emailRedirectTo: window.location.origin } });
    setLoading(false);
    if (error) return void toast.error(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos" : error.message);
    if (modo === "criar" && !data.session) toast.success("Conta criada! Confirme pelo link enviado ao seu e-mail.");
  }
  return (
    <div className="flex min-h-screen flex-col bg-brand text-brand-foreground">
      <div className="flex flex-1 flex-col justify-end px-6 pb-10">
        <img src="/icons/icon-192.png" alt="" className="mb-6 size-16 rounded-2xl" />
        <h1 className="text-3xl font-bold tracking-tight">Cifra</h1>
        <p className="mt-1 opacity-70">Seu assistente financeiro pessoal.</p>
      </div>
      <form onSubmit={submit} className="space-y-4 rounded-t-3xl bg-card px-6 pb-12 pt-8 text-card-foreground">
        <h2 className="text-lg font-semibold">{modo === "entrar" ? "Entrar" : "Primeiro acesso"}</h2>
        <div className="space-y-2"><Label htmlFor="email">E-mail</Label>
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-12" /></div>
        <div className="space-y-2"><Label htmlFor="senha">Senha</Label>
          <Input id="senha" type="password" minLength={6} required autoComplete={modo === "entrar" ? "current-password" : "new-password"} value={senha} onChange={(e) => setSenha(e.target.value)} className="h-12" /></div>
        <Button type="submit" disabled={loading} className="h-12 w-full rounded-xl text-base">{loading ? "Aguarde…" : modo === "entrar" ? "Entrar" : "Criar conta"}</Button>
        <Button type="button" variant="ghost" className="w-full" onClick={() => setModo(modo === "entrar" ? "criar" : "entrar")}>
          {modo === "entrar" ? "Primeiro acesso? Criar conta" : "Já tenho conta"}
        </Button>
      </form>
    </div>
  );
}

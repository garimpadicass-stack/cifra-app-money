import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { t } from "@/lib/i18n";
import { todayISO } from "@/lib/finance";
import { maiorDeIdade } from "@/lib/rules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function GoogleButton() {
  async function go() {
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
    if (error) toast.error(error.message.includes("not enabled") ? t("x.googleSetup") : error.message);
  }
  return (
    <button type="button" onClick={go}
      className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-input bg-card text-base font-medium text-card-foreground shadow-sm">
      <svg viewBox="0 0 48 48" className="size-5" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
      {t("login.google")}
    </button>
  );
}

export function LoginScreen() {
  const [modo, setModo] = useState<"entrar" | "criar">("entrar");
  const [email, setEmail] = useState(""); const [senha, setSenha] = useState("");
  const [apelido, setApelido] = useState(""); const [nasc, setNasc] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (modo === "criar") {
      if (!nasc) return void toast.error(t("login.nascInvalida"));
      if (!maiorDeIdade(nasc, todayISO())) return void toast.error(t("login.menor"));
    }
    setLoading(true);
    const { data, error } = modo === "entrar"
      ? await supabase.auth.signInWithPassword({ email, password: senha })
      : await supabase.auth.signUp({ email, password: senha, options: { emailRedirectTo: window.location.origin, data: { apelido: apelido.trim(), data_nascimento: nasc } } });
    setLoading(false);
    if (error) return void toast.error(error.message === "Invalid login credentials" ? t("login.invalid") : error.message);
    if (modo === "criar" && !data.session) toast.success(t("login.criada"));
  }
  return (
    <div className="flex min-h-screen flex-col bg-brand text-brand-foreground">
      <div className="flex flex-1 flex-col justify-end px-6 pb-10">
        <img src="/icons/icon-192.png" alt="" className="mb-6 size-16 rounded-2xl" />
        <h1 className="text-3xl font-bold tracking-tight">Cifra</h1>
        <p className="mt-1 opacity-70">{t("app.tagline")}</p>
      </div>
      <form onSubmit={submit} className="space-y-4 rounded-t-3xl bg-card px-6 pb-12 pt-8 text-card-foreground">
        <h2 className="text-lg font-semibold">{modo === "entrar" ? t("login.entrar") : t("login.primeiro")}</h2>
        <GoogleButton />
        <p className="text-center text-xs text-muted-foreground">{t("login.ou")}</p>
        {modo === "criar" && <>
          <div className="space-y-2"><Label htmlFor="apelido">{t("login.apelido")}</Label>
            <Input id="apelido" required maxLength={40} value={apelido} onChange={(e) => setApelido(e.target.value)} placeholder={t("login.apelidoEx")} className="h-12" /></div>
          <div className="space-y-2"><Label htmlFor="nasc">{t("login.nascimento")}</Label>
            <Input id="nasc" type="date" required max={todayISO()} value={nasc} onChange={(e) => setNasc(e.target.value)} className="h-12" /></div>
        </>}
        <div className="space-y-2"><Label htmlFor="email">{t("login.email")}</Label>
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-12" /></div>
        <div className="space-y-2"><Label htmlFor="senha">{t("login.senha")}</Label>
          <Input id="senha" type="password" minLength={6} required autoComplete={modo === "entrar" ? "current-password" : "new-password"} value={senha} onChange={(e) => setSenha(e.target.value)} className="h-12" /></div>
        <Button type="submit" disabled={loading} className="h-12 w-full rounded-xl text-base">{loading ? t("login.aguarde") : modo === "entrar" ? t("login.entrar") : t("login.criar")}</Button>
        <Button type="button" variant="ghost" className="w-full" onClick={() => setModo(modo === "entrar" ? "criar" : "entrar")}>
          {modo === "entrar" ? t("login.primeiroBtn") : t("login.jaTenho")}
        </Button>
      </form>
    </div>
  );
}

/** Shown after Google sign-in (or older accounts) when nickname/birth date are missing. */
export function CompletarPerfil({ onDone }: { onDone: () => void }) {
  const [apelido, setApelido] = useState(""); const [nasc, setNasc] = useState(""); const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!maiorDeIdade(nasc, todayISO())) return void toast.error(t("login.menor"));
    setLoading(true);
    const { error } = await supabase.from("perfis").upsert({ apelido: apelido.trim(), data_nascimento: nasc });
    setLoading(false);
    if (error) return void toast.error(error.message.includes("menor_de_idade") ? t("login.menor") : t("x.erroPerfil"));
    onDone();
  }
  return (
    <div className="flex min-h-screen flex-col bg-brand text-brand-foreground">
      <div className="flex flex-1 flex-col justify-end px-6 pb-10">
        <h1 className="text-3xl font-bold tracking-tight">{t("perfil.completar")}</h1>
        <p className="mt-1 opacity-70">{t("perfil.completarDesc")}</p>
      </div>
      <form onSubmit={submit} className="space-y-4 rounded-t-3xl bg-card px-6 pb-12 pt-8 text-card-foreground">
        <div className="space-y-2"><Label htmlFor="ap">{t("login.apelido")}</Label>
          <Input id="ap" required maxLength={40} value={apelido} onChange={(e) => setApelido(e.target.value)} placeholder={t("login.apelidoEx")} className="h-12" /></div>
        <div className="space-y-2"><Label htmlFor="nb">{t("login.nascimento")}</Label>
          <Input id="nb" type="date" required max={todayISO()} value={nasc} onChange={(e) => setNasc(e.target.value)} className="h-12" /></div>
        <Button type="submit" disabled={loading} className="h-12 w-full rounded-xl text-base">{loading ? t("login.aguarde") : t("perfil.continuar")}</Button>
        <Button type="button" variant="ghost" className="w-full" onClick={() => supabase.auth.signOut()}>{t("menu.sair")}</Button>
      </form>
    </div>
  );
}

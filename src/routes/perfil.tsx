import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/cifra/AppShell";
import { usePerfil } from "@/lib/queries";
import { formatDate } from "@/lib/finance";
import { t } from "@/lib/i18n";

export const Route = createFileRoute("/perfil")({
  head: () => ({ meta: [{ title: "Perfil · Cifra App" }, { name: "description", content: "Seu apelido e dados de perfil." }, { property: "og:title", content: "Perfil · Cifra App" }, { property: "og:description", content: "Seu perfil." }] }),
  component: Perfil,
});

function Perfil() {
  const { data: p } = usePerfil();
  return (
    <>
      <PageHeader title={t("perfil.title")} subtitle={p?.apelido} />
      <div className="-mt-5 px-4"><section className="card-soft space-y-2 p-4 text-sm">
        <p><span className="text-muted-foreground">{t("login.apelido")}: </span>{p?.apelido ?? "—"}</p>
        <p><span className="text-muted-foreground">{t("login.nascimento")}: </span>{formatDate(p?.data_nascimento ?? null)}</p>
      </section></div>
    </>
  );
}

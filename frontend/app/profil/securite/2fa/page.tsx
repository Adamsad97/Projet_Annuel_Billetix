import { PageShell } from "@/components/layout/page-shell";
import { TwoFactorManager } from "@/components/profile/two-factor-manager";
import { BackLink } from "@/components/ui/back-link";
import { getT } from "@/lib/i18n/server";

export default async function TwoFactorPage() {
  const t = await getT();
  return (
    <PageShell width="md">
      <BackLink href="/profil">{t("Profil")}</BackLink>

      <div className="mb-8">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink-1">{t("Sécurité du compte")}</h1>
        <p className="mt-1 text-sm text-ink-5">
          {t("Un code à usage unique protège l'accès à votre compte et à vos billets.")}
        </p>
      </div>

      <TwoFactorManager />
    </PageShell>
  );
}

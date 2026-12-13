import { PageShell } from "@/components/layout/page-shell";
import { NotificationPrefsManager } from "@/components/profile/notification-prefs-manager";
import { BackLink } from "@/components/ui/back-link";
import { getT } from "@/lib/i18n/server";

export default async function NotificationPrefsPage() {
  const t = await getT();
  return (
    <PageShell width="lg">
      <BackLink href="/profil">{t("Profil")}</BackLink>

      <div className="mb-8">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink-1">{t("Notifications")}</h1>
        <p className="mt-1 text-sm text-ink-5">{t("Choisissez les emails que vous souhaitez recevoir de BilleTix.")}</p>
      </div>

      <NotificationPrefsManager />
    </PageShell>
  );
}

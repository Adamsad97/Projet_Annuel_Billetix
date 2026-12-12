import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/legal/legal-page";
import { getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/translate";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Politique cookies") };
}

// Inventaire réel : à tenir à jour si le site stocke une nouvelle donnée dans le navigateur.
const storedItems = [
  {
    name: "billetix_locale",
    kind: msg("Cookie"),
    purpose: msg("Mémoriser la langue choisie."),
    lifetime: msg("1 an"),
  },
  {
    name: "billetix-theme",
    kind: msg("Stockage local"),
    purpose: msg("Mémoriser le thème clair ou sombre."),
    lifetime: msg("Jusqu'à effacement"),
  },
  {
    name: "billetix_access_token, billetix_refresh_token, billetix_user",
    kind: msg("Stockage local ou de session"),
    purpose: msg("Vous garder connecté de façon sécurisée."),
    lifetime: msg("Jusqu'à la déconnexion"),
  },
  {
    name: "billetix_last_activity, billetix_session_end_reason",
    kind: msg("Stockage local"),
    purpose: msg("Fermer la session après une période d'inactivité et vous en indiquer la raison."),
    lifetime: msg("Jusqu'à la déconnexion"),
  },
  {
    name: "__stripe_mid, __stripe_sid",
    kind: msg("Cookie Stripe"),
    purpose: msg("Sécuriser le paiement et prévenir la fraude, uniquement sur la page de paiement."),
    lifetime: msg("30 minutes à 1 an"),
  },
];

export default async function CookiesPage() {
  const t = await getT();
  return (
    <LegalPage
      title={t("Politique cookies")}
      updatedLabel={t("12 décembre 2026")}
      intro={t("La liste complète de ce que BilleTix enregistre dans votre navigateur, et pourquoi.")}
    >
      <LegalSection title={t("Notre engagement")}>
        <p className="rounded-xl bg-success/10 px-4 py-3 font-medium text-ink-2 ring-1 ring-inset ring-success/30">
          {t(
            "BilleTix n'utilise aucun cookie publicitaire, aucun traceur de mesure d'audience et ne revend aucune donnée de navigation.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("Ce que nous stockons sur votre appareil")}>
        <p>
          {t(
            "Seules les données strictement nécessaires au fonctionnement du site sont enregistrées dans votre navigateur. Conformément aux recommandations de la CNIL, elles ne nécessitent pas votre consentement.",
          )}
        </p>
        <div className="mt-2 overflow-x-auto rounded-xl ring-1 ring-inset ring-hairline-2">
          <table className="w-full min-w-[34rem] text-left text-xs">
            <thead className="bg-card text-ink-2">
              <tr>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  {t("Nom")}
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  {t("Type")}
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  {t("Finalité")}
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  {t("Durée")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline-2">
              {storedItems.map((item) => (
                <tr key={item.name}>
                  <td className="break-all px-3 py-2.5 font-mono text-ink-3">{item.name}</td>
                  <td className="px-3 py-2.5">{t(item.kind)}</td>
                  <td className="px-3 py-2.5">{t(item.purpose)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{t(item.lifetime)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LegalSection>

      <LegalSection title={t("Gérer ces données")}>
        <p>
          {t(
            "Vous pouvez effacer ces données à tout moment depuis les réglages de votre navigateur. Vous serez alors déconnecté et la langue et le thème reviendront à leur valeur par défaut.",
          )}
        </p>
      </LegalSection>
    </LegalPage>
  );
}

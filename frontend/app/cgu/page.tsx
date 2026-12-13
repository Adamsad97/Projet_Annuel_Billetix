import { LegalPage, LegalSection } from "@/components/legal/legal-page";
import { fetchPublicSettings, readBoundedNumber } from "@/lib/api/platform-settings";
import { getT } from "@/lib/i18n/server";

export default async function CguPage() {
  const t = await getT();
  // Part rendue au vendeur, réglée par l'admin : la page affiche toujours la valeur en vigueur.
  const sellerRefundPercent = readBoundedNumber((await fetchPublicSettings())?.resale_seller_refund_percent, 0, 100);
  return (
    <LegalPage
      title={t("Conditions générales d'utilisation")}
      updatedLabel={t("1 juillet 2026")}
      intro={t("Les règles d'usage de BilleTix, pour les acheteurs comme pour les organisateurs.")}
    >
      <LegalSection title={t("1. Objet")}>
        <p>
          {t(
            "Les présentes conditions régissent l'utilisation de la plateforme BilleTix, qui met en relation des organisateurs d'événements et des acheteurs de billets.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("2. Comptes utilisateurs")}>
        <p>
          {t(
            "Deux profils sont disponibles : acheteur et organisateur. Un même compte peut cumuler les deux rôles. Toute création d'événement par un organisateur est soumise à validation par l'équipe BilleTix sous 48h ouvrées.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("3. Billets et paiement")}>
        <p>
          {t(
            "Chaque billet acheté est associé à un QR code signé et à usage unique. Le paiement se fait par carte bancaire, via la plateforme de paiement sécurisée Stripe.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("4. Annulation et remboursement")}>
        <p>
          {t(
            "Un acheteur peut annuler sa commande jusqu'à 24h avant l'événement, sauf mention contraire de l'organisateur. En cas d'annulation de l'événement par l'organisateur, les billets sont automatiquement remboursés.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("5. Revente")}>
        <p>
          {t(
            "La revente de billets entre utilisateurs est autorisée exclusivement via la marketplace BilleTix, toujours au prix initial du billet : le nouvel acheteur paie ce prix, ni plus ni moins. Toute revente à profit est interdite.",
          )}
        </p>
        <p>
          {sellerRefundPercent === null
            ? t(
                "Un billet revendu n'est pas remboursé en intégralité : une fois le billet vendu, le vendeur est remboursé d'une part du prix de revente fixée par BilleTix, et BilleTix conserve le reste afin de dissuader les reventes. Le montant exact est affiché avant toute mise en revente.",
              )
            : t(
                "Un billet revendu n'est pas remboursé en intégralité : une fois le billet vendu, le vendeur est remboursé de {percent} % du prix de revente, et BilleTix conserve le reste afin de dissuader les reventes. Le montant exact est affiché avant toute mise en revente.",
                { percent: sellerRefundPercent },
              )}
        </p>
      </LegalSection>

      <LegalSection title={t("6. Reversements aux organisateurs")}>
        <p>
          {t(
            "Les fonds collectés sont reversés aux organisateurs après déduction de la commission de la plateforme, après la fin de l'événement.",
          )}
        </p>
      </LegalSection>
    </LegalPage>
  );
}

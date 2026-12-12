import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/legal-page";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Conditions générales de vente") };
}

// Aucun délai ni taux chiffré ici : ils sont réglables par l'administration (platform_settings).
export default async function CgvPage() {
  const t = await getT();
  return (
    <LegalPage
      title={t("Conditions générales de vente")}
      updatedLabel={t("12 décembre 2026")}
      intro={t("Ce qui s'applique quand vous achetez un billet : prix, paiement, annulation et revente.")}
    >
      <LegalSection title={t("1. Champ d'application")}>
        <p>
          {t(
            "Les présentes conditions s'appliquent à tout achat de billet effectué sur BilleTix. BilleTix agit en tant qu'intermédiaire : l'organisateur de l'événement reste responsable de son déroulement. Elles complètent les",
          )}{" "}
          <Link href="/cgu" className="text-link hover:text-link-hover">
            {t("conditions générales d'utilisation")}
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection title={t("2. Prix")}>
        <p>
          {t(
            "Les prix sont indiqués en euros, toutes taxes comprises. Les frais de service éventuels sont détaillés avant la validation de la commande et figurent sur la facture.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("3. Commande")}>
        <p>
          {t(
            "Les billets choisis sont réservés pendant une durée limitée, affichée à l'écran, le temps de finaliser le paiement. Passé ce délai, ils sont remis en vente. La commande est définitive dès la confirmation du paiement.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("4. Paiement")}>
        <p>
          {t(
            "Le paiement s'effectue par carte bancaire via Stripe, prestataire certifié PCI-DSS. BilleTix ne conserve jamais vos coordonnées bancaires. Une facture est envoyée par email après chaque paiement.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("5. Remise des billets")}>
        <p>
          {t(
            "Vos billets sont disponibles dans « Mes billets » dès la confirmation du paiement. Chaque billet porte un QR code signé, à usage unique, contrôlé à l'entrée de l'événement.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("6. Absence de droit de rétractation")}>
        <p>
          {t(
            "Conformément à l'article L221-28 12° du Code de la consommation, le droit de rétractation ne s'applique pas aux billets donnant accès à une activité de loisirs à une date déterminée.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("7. Annulation et remboursement")}>
        <p>
          {t(
            "Vous pouvez annuler votre commande depuis votre espace jusqu'au délai d'annulation fixé par la plateforme avant le début de l'événement. Si l'organisateur annule l'événement, vos billets sont remboursés automatiquement sur le moyen de paiement utilisé. En cas de report, un remboursement peut être demandé pendant une durée limitée.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("8. Revente et transfert")}>
        <p>
          {t(
            "Un billet peut être revendu uniquement sur la bourse de revente BilleTix, à un prix ne dépassant pas sa valeur faciale, ou transféré gratuitement à un proche jusqu'à un délai avant l'événement. Le billet d'origine est alors annulé et un nouveau QR code est émis. Un billet revendu n'est remboursé au vendeur qu'en partie, selon les conditions générales d'utilisation.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("9. Réclamations et médiation")}>
        <p>
          {t(
            "Pour toute réclamation, contactez-nous via la page Contact. En l'absence de solution amiable, vous pouvez recourir gratuitement à un médiateur de la consommation.",
          )}
        </p>
      </LegalSection>
    </LegalPage>
  );
}

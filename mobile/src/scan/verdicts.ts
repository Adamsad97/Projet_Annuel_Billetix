import type { ScanResultCode } from "@/api/scan";

export type Tone = "success" | "warning" | "danger";

export interface VerdictCopy {
  label: string;
  hint: string;
  tone: Tone;
}

export const VERDICTS: Record<ScanResultCode, VerdictCopy> = {
  SUCCESS: { label: "Entrée validée", hint: "Le billet est valide.", tone: "success" },
  ALREADY_USED: { label: "Billet déjà utilisé", hint: "Ce billet a déjà servi à entrer.", tone: "danger" },
  INVALID: { label: "QR code invalide", hint: "Code inconnu ou falsifié.", tone: "danger" },
  CANCELLED: { label: "Billet annulé", hint: "Billet annulé ou remboursé.", tone: "danger" },
  SUPERSEDED: {
    label: "Billet revendu ou offert",
    hint: "Ce QR appartient à l'ancien titulaire : seul le nouveau titulaire peut entrer.",
    tone: "danger",
  },
  FOR_RESALE: {
    label: "Billet mis en revente",
    hint: "Son titulaire l'a mis en vente : entrée impossible tant que l'annonce est active.",
    tone: "danger",
  },
  WRONG_EVENT: { label: "Autre événement", hint: "Ce billet est valable pour un autre événement.", tone: "danger" },
  EVENT_UNAVAILABLE: { label: "Événement fermé", hint: "Événement annulé, suspendu ou non publié.", tone: "danger" },
  TOO_LATE: { label: "Contrôle terminé", hint: "L'événement est terminé : plus d'entrée possible.", tone: "danger" },
  EXPIRED: { label: "QR expiré", hint: "Demandez d'afficher le billet en direct dans l'application.", tone: "warning" },
  STATIC_REFUSED: {
    label: "Capture ou PDF",
    hint: "Demandez d'afficher le billet en direct dans l'application.",
    tone: "warning",
  },
  TOO_EARLY: { label: "Contrôle pas encore ouvert", hint: "Trop tôt : la personne doit revenir à l'ouverture.", tone: "warning" },
};

// Apparence commune des boutons et liens-boutons. Taille, marges et largeur
// restent propres à chaque usage : buttonClass("primary", "px-5 py-2.5").

const VARIANTS = {
  /** Action principale : couleur de la marque, légère ombre colorée. */
  primary:
    "bg-brand font-semibold text-white shadow-md shadow-brand/25 transition-[background-color,box-shadow,opacity] hover:bg-brand-hover hover:shadow-lg hover:shadow-brand/30 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none",
  /** Action secondaire : contour discret. */
  secondary:
    "border border-hairline-3 bg-card font-medium text-ink-2 transition-colors hover:border-hairline-5 hover:bg-hairline-1 hover:text-ink-1 disabled:cursor-not-allowed disabled:opacity-50",
} as const;

export type ButtonVariant = keyof typeof VARIANTS;

export function buttonClass(variant: ButtonVariant, extra = ""): string {
  return extra ? `${VARIANTS[variant]} ${extra}` : VARIANTS[variant];
}

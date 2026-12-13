/**
 * Part du prix de revente rendue au vendeur, en centimes, selon le pourcentage réglé par l'admin
 * (resale_seller_refund_percent). Arrondie au centime inférieur : le vendeur n'est jamais remboursé de plus.
 * Un réglage absent ou invalide ne rembourse rien de plus que le prix, et rien de moins que zéro.
 */
export function sellerRefundCentsFor(resaleCents: number, sellerRefundPercent: number): number {
  if (!Number.isFinite(sellerRefundPercent)) {
    throw new Error("Réglage resale_seller_refund_percent invalide");
  }
  const boundedPercent = Math.min(Math.max(sellerRefundPercent, 0), 100);
  return Math.floor((resaleCents * boundedPercent) / 100);
}

// Découpage des listes en pages, « ← Précédent · Page 2 / 5 · Suivant → ». Pages numérotées à partir de 1.

/** Taille de page tant que le réglage admin (list_page_size) n'est pas chargé. */
export const DEFAULT_PAGE_SIZE = 5;

/** Taille de page utilisable : entier d'au moins 1, sinon la valeur par défaut. */
export function normalizePageSize(value: unknown): number {
  const size = typeof value === "number" ? value : Number(value);
  return Number.isInteger(size) && size >= 1 ? size : DEFAULT_PAGE_SIZE;
}

export function pageCountOf(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(Math.max(0, total) / pageSize));
}

/** Page ramenée dans [1, nombre de pages] (ex. après un filtre qui réduit la liste). */
export function clampPage(page: number, total: number, pageSize: number): number {
  return Math.min(Math.max(1, Math.floor(page)), pageCountOf(total, pageSize));
}

/** Décalage à envoyer à l'API (offset) pour une page donnée. */
export function offsetOf(page: number, pageSize: number): number {
  return (Math.max(1, page) - 1) * pageSize;
}

/** Éléments de la page demandée, pour une liste déjà entièrement chargée. */
export function paginate<T>(items: readonly T[], page: number, pageSize: number): T[] {
  const current = clampPage(page, items.length, pageSize);
  return items.slice(offsetOf(current, pageSize), offsetOf(current, pageSize) + pageSize);
}

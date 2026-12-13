// Découpage des listes en pages, « ← Précédent · Page 2 / 5 · Suivant → ». Pages numérotées à partir de 1.

/** Taille de page tant que le réglage admin (list_page_size) n'est pas chargé. */
export const DEFAULT_PAGE_SIZE = 5;

/** Taille de page utilisable : entier d'au moins 1, sinon la valeur par défaut. */
export function normalizePageSize(settingValue: unknown): number {
  const pageSize = typeof settingValue === "number" ? settingValue : Number(settingValue);
  return Number.isInteger(pageSize) && pageSize >= 1 ? pageSize : DEFAULT_PAGE_SIZE;
}

export function pageCountOf(totalItems: number, pageSize: number): number {
  return Math.max(1, Math.ceil(Math.max(0, totalItems) / pageSize));
}

/** Page ramenée dans [1, nombre de pages] (ex. après un filtre qui réduit la liste). */
export function clampPage(requestedPage: number, totalItems: number, pageSize: number): number {
  return Math.min(Math.max(1, Math.floor(requestedPage)), pageCountOf(totalItems, pageSize));
}

/** Décalage à envoyer à l'API (offset) pour une page donnée. */
export function offsetOf(page: number, pageSize: number): number {
  return (Math.max(1, page) - 1) * pageSize;
}

/** Éléments de la page demandée, pour une liste déjà entièrement chargée. */
export function paginate<Item>(items: readonly Item[], requestedPage: number, pageSize: number): Item[] {
  const currentPage = clampPage(requestedPage, items.length, pageSize);
  const firstIndex = offsetOf(currentPage, pageSize);
  return items.slice(firstIndex, firstIndex + pageSize);
}

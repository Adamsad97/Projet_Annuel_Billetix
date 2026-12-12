"use client";

import { useEffect, useMemo, useState } from "react";
import { apiGet } from "@/lib/api/client";
import { clampPage, DEFAULT_PAGE_SIZE, normalizePageSize, pageCountOf, paginate } from "./paginate";

// Une seule lecture du réglage par onglet, partagée par toutes les listes de la page.
let pageSizeRequest: Promise<number> | null = null;

function loadPageSize(): Promise<number> {
  pageSizeRequest ??= apiGet<{ list_page_size?: unknown }>("/platform/settings")
    .then((settings) => normalizePageSize(settings?.list_page_size))
    .catch(() => {
      pageSizeRequest = null; // nouvel essai au prochain affichage
      return DEFAULT_PAGE_SIZE;
    });
  return pageSizeRequest;
}

/** Éléments par page réglés par l'admin (list_page_size), 5 tant qu'ils ne sont pas chargés. */
export function usePageSize(): number {
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  useEffect(() => {
    let active = true;
    loadPageSize().then((size) => {
      if (active) setPageSize(size);
    });
    return () => {
      active = false;
    };
  }, []);
  return pageSize;
}

/**
 * Pagination d'une liste déjà entièrement chargée (découpage côté navigateur).
 * @param resetKey critères affichés (filtre, recherche, tri) : quand ils changent, retour à la page 1.
 * Une simple mise à jour des données (après une action) garde la page courante.
 */
export function useClientPagination<T>(items: readonly T[], resetKey?: string) {
  const pageSize = usePageSize();
  const [page, setPage] = useState(1);
  const [lastKey, setLastKey] = useState(resetKey);
  if (lastKey !== resetKey) {
    setLastKey(resetKey);
    setPage(1);
  }
  const current = clampPage(page, items.length, pageSize);
  const pageItems = useMemo(() => paginate(items, current, pageSize), [items, current, pageSize]);
  return { pageItems, page: current, pageCount: pageCountOf(items.length, pageSize), setPage, pageSize };
}

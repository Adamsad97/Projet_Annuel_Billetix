"use client";

import { useEffect, useMemo, useState } from "react";
import { apiGet } from "@/lib/api/client";
import { clampPage, DEFAULT_PAGE_SIZE, normalizePageSize, pageCountOf, paginate } from "./paginate";

// Une seule lecture du réglage par onglet, partagée par toutes les listes de la page.
let pageSizeRequest: Promise<number> | null = null;

function loadPageSize(): Promise<number> {
  pageSizeRequest ??= apiGet<{ list_page_size?: unknown }>("/platform/settings")
    .then((publicSettings) => normalizePageSize(publicSettings?.list_page_size))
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
    let isMounted = true;
    loadPageSize().then((loadedPageSize) => {
      if (isMounted) setPageSize(loadedPageSize);
    });
    return () => {
      isMounted = false;
    };
  }, []);
  return pageSize;
}

/**
 * Pagination d'une liste déjà entièrement chargée (découpage côté navigateur).
 * @param criteriaKey critères affichés (filtre, recherche, tri) : quand ils changent, retour à la page 1.
 * Une simple mise à jour des données (après une action) garde la page courante.
 */
export function useClientPagination<Item>(items: readonly Item[], criteriaKey?: string) {
  const pageSize = usePageSize();
  const [requestedPage, setPage] = useState(1);
  const [previousCriteriaKey, setPreviousCriteriaKey] = useState(criteriaKey);
  if (previousCriteriaKey !== criteriaKey) {
    setPreviousCriteriaKey(criteriaKey);
    setPage(1);
  }
  const currentPage = clampPage(requestedPage, items.length, pageSize);
  const pageItems = useMemo(() => paginate(items, currentPage, pageSize), [items, currentPage, pageSize]);
  return { pageItems, page: currentPage, pageCount: pageCountOf(items.length, pageSize), setPage, pageSize };
}

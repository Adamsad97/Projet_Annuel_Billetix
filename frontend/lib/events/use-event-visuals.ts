"use client";

import { useEffect, useState } from "react";
import { getEvent } from "@/lib/api/events";
import { apiCategoryMeta } from "@/lib/constants/events";

export interface EventVisual {
  posterUrl: string | null;
  coverUrl: string | null;
  /** Fond coloré de la catégorie, quand l'événement n'a pas de visuel. */
  band: string;
  emoji: string;
}

// Visuels déjà chargés pendant la visite : un seul appel par événement, même d'une page à l'autre.
const loadedVisuals = new Map<string, Promise<EventVisual | null>>();

function loadVisual(eventId: string): Promise<EventVisual | null> {
  let pending = loadedVisuals.get(eventId);
  if (!pending) {
    pending = getEvent(eventId)
      .then((event) => {
        const meta = apiCategoryMeta[event.category] ?? apiCategoryMeta.AUTRE;
        return { posterUrl: event.poster_url, coverUrl: event.cover_url ?? null, band: meta.band, emoji: meta.emoji };
      })
      // Événement supprimé ou injoignable : la carte garde son fond par défaut.
      .catch(() => null);
    loadedVisuals.set(eventId, pending);
  }
  return pending;
}

/** Affiche, couverture et couleur de catégorie des événements demandés (fiche publique de chacun). */
export function useEventVisuals(eventIds: Array<string | undefined>): Record<string, EventVisual> {
  const [visuals, setVisuals] = useState<Record<string, EventVisual>>({});
  const uniqueIds = [...new Set(eventIds.filter((eventId): eventId is string => Boolean(eventId)))].sort().join(",");

  useEffect(() => {
    if (!uniqueIds) return;
    let cancelled = false;
    const ids = uniqueIds.split(",");
    Promise.all(ids.map(loadVisual)).then((results) => {
      if (cancelled) return;
      const loaded: Record<string, EventVisual> = {};
      results.forEach((visual, index) => {
        if (visual) loaded[ids[index]] = visual;
      });
      setVisuals(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [uniqueIds]);

  return visuals;
}

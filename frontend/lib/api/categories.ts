// Client des catégories d'événement gérées par l'admin (GET et CRUD /events/categories).

import { getApiBaseUrl } from "./base-url";
import { FICTIONAL_CATEGORIES, fictionalCategoryCounts } from "@/lib/demo/catalogue";
import { eventsQueryString, useFictionalCatalogue, type ListEventsParams } from "./events";
import { apiDelete, apiGet, apiPatch, apiPost } from "./client";
import { ApiError, extractErrorMessage } from "./http-error";
import { t } from "@/lib/i18n/translate";

const API_URL = getApiBaseUrl();

export interface ApiCategory {
  id: string;
  code: string;
  label: string;
  emoji: string | null;
  display_order: number;
  is_active: boolean;
}

// Lecture publique (pas de token requis) — safe à appeler depuis un
// composant serveur, même pattern que listPublishedEvents.
async function getPublicJson<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`);
  } catch {
    throw new ApiError(0, t("Impossible de contacter le serveur — vérifiez votre connexion ou réessayez plus tard."));
  }
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // Réponse sans corps JSON.
  }
  if (!response.ok) {
    throw new ApiError(response.status, extractErrorMessage(data, t("Une erreur est survenue, veuillez réessayer.")));
  }
  return data as T;
}

/** Catégories actives, pour le dropdown organisateur et les filtres catalogue. */
export async function listCategories(): Promise<ApiCategory[]> {
  if (await useFictionalCatalogue()) return FICTIONAL_CATEGORIES;
  return getPublicJson<ApiCategory[]>("/events/categories");
}

/** Nombre d'événements par catégorie selon les autres filtres choisis. */
export async function getCategoryCounts(filters: ListEventsParams = {}): Promise<Record<string, number>> {
  if (await useFictionalCatalogue()) return fictionalCategoryCounts(filters);
  return getPublicJson<Record<string, number>>(`/events/categories/counts${eventsQueryString(filters)}`);
}

/** Toutes les catégories, y compris désactivées — réservé à l'espace Admin. */
export function listAllCategories(): Promise<ApiCategory[]> {
  return apiGet<ApiCategory[]>("/events/categories/all");
}

export interface CreateCategoryDto {
  code: string;
  label: string;
  emoji?: string;
  display_order?: number;
}

export function createCategory(dto: CreateCategoryDto): Promise<ApiCategory> {
  return apiPost<ApiCategory>("/events/categories", dto);
}

export interface UpdateCategoryDto {
  /** Changement recopié par le serveur sur les événements de la catégorie. */
  code?: string;
  label?: string;
  emoji?: string;
  display_order?: number;
  is_active?: boolean;
}

export function updateCategory(id: string, dto: UpdateCategoryDto): Promise<ApiCategory> {
  return apiPatch<ApiCategory>(`/events/categories/${id}`, dto);
}

export function deleteCategory(id: string): Promise<{ success: true }> {
  return apiDelete<{ success: true }>(`/events/categories/${id}`);
}

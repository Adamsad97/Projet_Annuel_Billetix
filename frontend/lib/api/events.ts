// Client pour les endpoints /events de l'api-gateway
// (backend/api-gateway/src/event/event.controller.ts). Câblage réel.

import { getApiBaseUrl } from "./base-url";
import { apiDelete, apiGet, apiPatch, apiPost } from "./client";
import {
  fictionalPeriodCounts,
  fictionalTickets,
  findFictionalEvent,
  searchFictionalEvents,
} from "@/lib/demo/catalogue";
import { ApiError, extractErrorMessage } from "./http-error";
import type { ApiTicket } from "./tickets";
import { t, msg } from "@/lib/i18n/translate";

const API_URL = getApiBaseUrl();

// Statuts du backend ; un rejet repasse en DRAFT avec rejection_reason.
export type ApiEventStatus =
  "DRAFT" | "PENDING_VALIDATION" | "PUBLISHED" | "SUSPENDED" | "POSTPONED" | "CANCELLED" | "TERMINATED" | "ARCHIVED";

export interface ApiEvent {
  id: string;
  organizer_id: string;
  title: string;
  /** Adresse lisible de la page publique (cf. lib/format/event-path.ts). */
  slug: string | null;
  description: string;
  // Code d'une catégorie gérée depuis l'espace Admin (cf. lib/api/categories.ts).
  category: string;
  status: ApiEventStatus;
  is_non_profit: boolean;
  non_profit_document_url: string | null;
  non_profit_verified: boolean;
  /** Justificatif refusé par un admin (null tant qu'il n'est pas refusé). */
  non_profit_rejected_at: string | null;
  non_profit_rejection_reason: string | null;
  start_date: string;
  end_date: string;
  timezone: string;
  venue_name: string;
  venue_address_line1: string;
  venue_address_line2: string | null;
  venue_city: string;
  venue_postal_code: string;
  venue_country: string;
  // Colonne DECIMAL renvoyée en texte : convertir avec Number() à l'usage.
  venue_latitude: string | null;
  venue_longitude: string | null;
  poster_url: string | null;
  /** Taux de TVA du prix des billets (fraction en texte : « 0.0550 »). */
  vat_rate?: string;
  /** Libellé du taux choisi (« Spectacles vivants »). */
  vat_rate_label?: string | null;
  /** Couverture horizontale (16:9) des cartes ; à défaut, l'affiche. */
  cover_url: string | null;
  /** Mis « À la une » de l'accueil par un admin (null : non). */
  featured_at?: string | null;
  total_capacity: number;
  sales_start_date: string;
  sales_end_date: string;
  refund_policy: "NON_REFUNDABLE" | "REFUNDABLE";
  refund_deadline_days: number | null;
  access_conditions: string | null;
  commission_rate: string;
  rejection_reason: string | null;
  suspension_reason: string | null;
  cancellation_reason: string | null;
  // Report accepté : date annoncée à l'achat, motif, annonce de la nouvelle
  // date (null tant qu'elle est à venir, statut POSTPONED).
  postponed_at?: string | null;
  postponement_reason?: string | null;
  original_start_date?: string | null;
  original_end_date?: string | null;
  rescheduled_at?: string | null;
  validated_at: string | null;
  validation_requested_at: string | null;
  // Masqué par un admin : hors catalogue, page publique indisponible.
  is_hidden?: boolean;
  hidden_reason?: string | null;
  created_at: string;
}

export type TicketCategoryVisibility = "PUBLIC" | "PROMO_CODE" | "HIDDEN";

/** Libellés lisibles de la visibilité d'une catégorie de billet. */
export const ticketVisibilityLabels: Record<TicketCategoryVisibility, string> = {
  PUBLIC: msg("Publique"),
  PROMO_CODE: msg("Avec code promo"),
  HIDDEN: msg("Masquée"),
};

export interface ApiTicketCategory {
  id: string;
  event_id: string;
  name: string;
  description: string | null;
  price_ht: string;
  // Prix payé par le client (TVA incluse), calculé par le serveur avec le
  // même arrondi qu'à la commande — c'est lui qui s'affiche aux clients.
  price_ttc: number;
  quota: number;
  remaining_quota: number;
  max_per_order: number;
  visibility: TicketCategoryVisibility;
  is_active: boolean;
}

export interface ListEventsParams {
  category?: string;
  city?: string;
  page?: number;
  q?: string;
  min_price?: number;
  max_price?: number;
  // Filtre "près de moi" — les trois doivent être fournis ensemble, cf.
  // event.service.ts listPublished() côté event-service (formule Haversine).
  lat?: number;
  lng?: number;
  radius_km?: number;
  /** « Plus de X km » : au-delà de cette distance (avec lat et lng). */
  min_distance_km?: number;
  /** Seulement les événements mis « À la une » par un admin. */
  featured?: boolean;
  // Période (ISO 8601) : événements qui se déroulent au moins en partie dedans.
  date_from?: string;
  date_to?: string;
  sort?: "date" | "recent" | "price_asc" | "price_desc";
}

export interface ListEventsResult {
  data: ApiEvent[];
  total: number;
}

async function getJson<T>(path: string): Promise<T> {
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

/** Nombre d'événements par période nommée (filtre Date), en une requête. */
/** Nombre d'événements par période du filtre Date, en une requête. */
export async function countEventsByPeriod(
  periods: Array<{ key: string; from: string; to?: string }>,
  filters: ListEventsParams = {},
): Promise<Record<string, number>> {
  if (await useFictionalCatalogue()) return fictionalPeriodCounts(periods, filters);
  return apiPost<Record<string, number>>(`/events/counts/by-period${eventsQueryString(filters)}`, { periods });
}

/** « ?q=afro&city=paris » à partir des filtres renseignés (« » si aucun). */
export function eventsQueryString(params: ListEventsParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "" && value !== null) {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

// Décision partagée par les lectures du catalogue pendant un court instant,
// pour ne pas interroger l'API une fois par carte.
let catalogueProbe: { at: number; value: Promise<boolean> } | null = null;

/** Vrai quand l'API n'a aucun événement publié, ou qu'elle ne répond pas. */
export function useFictionalCatalogue(): Promise<boolean> {
  const now = Date.now();
  if (!catalogueProbe || now - catalogueProbe.at >= 2000) {
    catalogueProbe = {
      at: now,
      value: getJson<ListEventsResult>("/events")
        .then((result) => result.total === 0)
        .catch(() => true),
    };
  }
  return catalogueProbe.value;
}

export async function listPublishedEvents(params: ListEventsParams = {}): Promise<ListEventsResult> {
  if (await useFictionalCatalogue()) return searchFictionalEvents(params);
  return getJson<ListEventsResult>(`/events${eventsQueryString(params)}`);
}

export async function getEvent(id: string): Promise<ApiEvent> {
  if (await useFictionalCatalogue()) {
    const event = findFictionalEvent(id);
    if (!event) throw new ApiError(404, t("Événement introuvable."));
    return event;
  }
  return getJson<ApiEvent>(`/events/${id}`);
}

export async function getEventBySlug(slug: string): Promise<ApiEvent> {
  if (await useFictionalCatalogue()) {
    const event = findFictionalEvent(slug);
    if (!event) throw new ApiError(404, t("Événement introuvable."));
    return event;
  }
  return getJson<ApiEvent>(`/events/by-slug/${encodeURIComponent(slug)}`);
}

/** Taux appliqués au prix d'un billet (réglages admin), pour l'organisateur. */
export interface PricingPolicy {
  /** Taux de TVA de l'événement en cours de saisie (ajouté par le formulaire, pas par l'API). */
  tva_rate: number;
  commission_standard_percent: number;
  commission_large_event_percent: number;
  large_event_threshold: number;
  stripe_fee_percent: number;
  stripe_fee_fixed_eur: number;
  free_ticket_fee_eur: number;
}

export function getPricingPolicy(): Promise<PricingPolicy> {
  return apiGet<PricingPolicy>("/events/pricing-policy");
}

export async function getEventCategories(id: string): Promise<ApiTicketCategory[]> {
  if (await useFictionalCatalogue()) return fictionalTickets(id);
  return getJson<ApiTicketCategory[]>(`/events/${id}/categories`);
}

export interface CreateEventDto {
  title: string;
  description: string;
  category: string;
  start_date: string;
  end_date: string;
  venue_name: string;
  venue_address_line1: string;
  venue_city: string;
  venue_postal_code: string;
  venue_country: string;
  venue_latitude?: number;
  venue_longitude?: number;
  poster_url: string;
  cover_url?: string;
  /** Taux de TVA choisi dans la liste de l'admin. */
  vat_rate_id?: string;
  total_capacity: number;
  sales_start_date: string;
  sales_end_date: string;
  refund_policy: "NON_REFUNDABLE" | "REFUNDABLE";
}

export function createEvent(dto: CreateEventDto): Promise<ApiEvent> {
  return apiPost<ApiEvent>("/events", dto);
}

// Champs modifiables selon le statut : tout en brouillon, seulement description, affiche et accès une fois soumis.
export const EVENT_COSMETIC_FIELDS = ["description", "poster_url", "cover_url", "access_conditions"] as const;

// Distinct de CreateEventDto : access_conditions n'est modifiable qu'en édition.
export interface UpdateEventDto {
  /** Brouillon : déclaration « à but non lucratif ». */
  is_non_profit?: boolean;
  /** Justificatif « à but non lucratif » (brouillon, ou nouveau après un refus). */
  non_profit_document_url?: string;
  title?: string;
  description?: string;
  category?: string;
  start_date?: string;
  end_date?: string;
  venue_name?: string;
  venue_address_line1?: string;
  venue_city?: string;
  venue_postal_code?: string;
  venue_country?: string;
  venue_latitude?: number;
  venue_longitude?: number;
  poster_url?: string;
  /** null : couverture retirée. */
  cover_url?: string | null;
  /** Brouillon seulement : taux de TVA choisi dans la liste de l'admin. */
  vat_rate_id?: string;
  total_capacity?: number;
  sales_start_date?: string;
  sales_end_date?: string;
  refund_policy?: "NON_REFUNDABLE" | "REFUNDABLE";
  access_conditions?: string;
}

export function updateEvent(eventId: string, dto: UpdateEventDto): Promise<ApiEvent> {
  return apiPatch<ApiEvent>(`/events/${eventId}`, dto);
}

export interface CreateTicketCategoryDto {
  name: string;
  price_ht: number;
  quota: number;
  max_per_order?: number;
}

export function createTicketCategory(eventId: string, dto: CreateTicketCategoryDto): Promise<ApiTicketCategory> {
  return apiPost<ApiTicketCategory>(`/events/${eventId}/categories`, dto);
}

/** Brouillon uniquement : les billets ne changent plus une fois l'événement soumis. */
export function updateTicketCategory(
  categoryId: string,
  dto: Partial<CreateTicketCategoryDto>,
): Promise<ApiTicketCategory> {
  return apiPatch<ApiTicketCategory>(`/events/ticket-categories/${categoryId}`, dto);
}

export function deleteTicketCategory(categoryId: string): Promise<{ success: boolean }> {
  return apiDelete<{ success: boolean }>(`/events/ticket-categories/${categoryId}`);
}

export function submitEventForValidation(eventId: string): Promise<ApiEvent> {
  return apiPost<ApiEvent>(`/events/${eventId}/submit`);
}

export function duplicateEvent(eventId: string): Promise<ApiEvent> {
  return apiPost<ApiEvent>(`/events/${eventId}/duplicate`);
}

export interface ApiValidationRequest {
  id: string;
  event_id: string;
  admin_id: string;
  message: string;
  responded_at: string | null;
  response: string | null;
  created_at: string;
}

export function getValidationRequests(eventId: string): Promise<ApiValidationRequest[]> {
  return apiGet<ApiValidationRequest[]>(`/events/${eventId}/validation-requests`);
}

export function respondToValidationRequest(requestId: string, response: string): Promise<{ success: true }> {
  return apiPost<{ success: true }>(`/events/validation-requests/${requestId}/respond`, { response });
}

export interface ApiEventFillStats {
  total_quota: number;
  remaining: number;
  sold: number;
  fill_rate: number;
  categories: Array<{
    id: string;
    name: string;
    quota: number;
    remaining_quota: number;
    sold: number;
    price_ht: number;
  }>;
}

export interface ApiEventRevenue {
  orders_count: number;
  revenue_ht: number;
  revenue_ttc: number;
  total_commission: number;
  net_organizer_amount: number;
}

export interface ApiEventTicketStats {
  total: number;
  used: number;
  active: number;
  cancelled: number;
  for_resale: number;
}

export interface ApiEventDashboardDetail {
  event: ApiEvent;
  fill_stats: ApiEventFillStats;
  revenue: ApiEventRevenue;
  tickets: ApiEventTicketStats;
}

export function getEventDashboardDetail(eventId: string): Promise<ApiEventDashboardDetail> {
  return apiGet<ApiEventDashboardDetail>(`/events/${eventId}/dashboard`);
}

export function getEventAttendees(eventId: string): Promise<ApiTicket[]> {
  return apiGet<ApiTicket[]>(`/events/${eventId}/attendees`);
}

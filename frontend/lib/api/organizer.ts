// Client des endpoints organisateur de la passerelle (événements et paiements).

import { apiGet, apiPost } from "./client";
import type { ApiSalesTrendPoint } from "./admin";

export type ApiEventStatus =
  "DRAFT" | "PENDING_VALIDATION" | "PUBLISHED" | "CANCELLED" | "TERMINATED" | "ARCHIVED" | "SUSPENDED" | "POSTPONED";

export interface ApiOrganizerEventSummary {
  id: string;
  title: string;
  status: ApiEventStatus;
  start_date: string;
  category: string;
  venue_name: string;
  venue_city: string;
  // Masqué au public par l'administration (hors catalogue, page indisponible).
  is_hidden?: boolean;
  hidden_reason?: string | null;
  suspension_reason?: string | null;
  sold: number;
  total_quota: number;
  fill_rate: number;
  revenue_ttc: number;
}

export interface ApiOrganizerDashboard {
  totals: {
    events_count: number;
    upcoming_events_count: number;
    revenue_ttc: number;
    tickets_sold: number;
    pending_balance: number;
    total_earned: number;
  };
  events: ApiOrganizerEventSummary[];
}

export function getOrganizerDashboard(): Promise<ApiOrganizerDashboard> {
  return apiGet<ApiOrganizerDashboard>("/events/me/dashboard");
}

/** Ventes jour par jour sur les seuls événements de l'organisateur connecté. */
export function getMySalesTrend(from: string, to: string): Promise<ApiSalesTrendPoint[]> {
  const search = new URLSearchParams({ from, to });
  return apiGet<ApiSalesTrendPoint[]>(`/events/me/sales-trend?${search.toString()}`);
}

export type ApiPayoutStatus = "PENDING" | "PROCESSING" | "TO_TRANSFER" | "COMPLETED" | "BLOCKED" | "FAILED";

export interface ApiPayout {
  id: string;
  event_id: string;
  // Enrichis côté gateway (payment.controller.ts myPayouts) — le reversement
  // ne connaît en base que l'event_id.
  event_title: string | null;
  event_venue_name: string | null;
  status: ApiPayoutStatus;
  gross_amount: number;
  commission_amount: number;
  payment_fees_amount: number;
  net_amount: number;
  /** Événement reporté, nouvelle date à venir : rien n'est versé d'ici là. */
  on_hold_for_postponement?: boolean;
  /** Frais des billets gratuits déduits (à la charge de l'organisateur). */
  free_ticket_fees_amount?: number;
  /** Montants dus déduits de ce reversement au moment du virement. */
  offset_amount?: number;
  /** Montant dû soldé par ce reversement. */
  settled_by_payout_id?: string | null;
  scheduled_at: string;
  processed_at: string | null;
  blocked_reason: string | null;
  requested_early_at: string | null;
}

export function getMyPayouts(): Promise<ApiPayout[]> {
  return apiGet<ApiPayout[]>("/payments/payouts/me");
}

export interface ApiOrganizerBalance {
  pending_balance: number;
  total_earned: number;
  payouts_count: number;
}

export function getMyBalance(): Promise<ApiOrganizerBalance> {
  return apiGet<ApiOrganizerBalance>("/payments/balance/me");
}

export function requestEarlyPayout(payoutId: string): Promise<ApiPayout> {
  return apiPost<ApiPayout>(`/payments/payouts/${payoutId}/request-early`);
}

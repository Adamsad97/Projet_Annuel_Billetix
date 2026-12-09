import { apiRequest } from "@/api/client";

export type ScanResultCode =
  | "SUCCESS"
  | "ALREADY_USED"
  | "INVALID"
  | "CANCELLED"
  | "WRONG_EVENT"
  | "SUPERSEDED"
  | "EXPIRED"
  | "STATIC_REFUSED"
  | "EVENT_UNAVAILABLE"
  | "TOO_EARLY"
  | "TOO_LATE"
  | "FOR_RESALE";

export interface ApiScanResponse {
  result: ScanResultCode;
  ticket_id: string;
  ticket?: {
    id: string;
    holder_first_name: string;
    holder_last_name: string;
    ticket_category_name: string;
    reference: string;
  };
}

export interface OfflinePack {
  algorithm: "Ed25519";
  public_key: string;
  rotation_seconds: number;
  tolerance_steps: number;
  generated_at: string;
  tickets: Array<{ id: string; fingerprint: string; status: string }>;
  event: {
    id: string;
    status: string;
    is_hidden: boolean;
    start_date: string;
    end_date: string | null;
    timezone: string | null;
  };
  scan_opens_before_minutes: number;
  scan_closes_after_minutes: number;
}

export interface OfflineScanEntry {
  qr_token: string;
  ticket_id?: string;
  scanned_at_offline: string;
  device_info?: string;
}

export interface EntryStats {
  admitted: number;
  expected: number;
}

export function scanTicket(token: string, eventId: string, qrToken: string, deviceInfo?: string): Promise<ApiScanResponse> {
  return apiRequest<ApiScanResponse>(
    "/tickets/scan",
    { method: "POST", body: JSON.stringify({ event_id: eventId, qr_token: qrToken, device_info: deviceInfo }) },
    token,
  );
}

export function getEntryStats(token: string, eventId: string): Promise<EntryStats> {
  return apiRequest<EntryStats>(`/tickets/event/${eventId}/entry-stats`, {}, token);
}

export function getOfflinePack(token: string, eventId: string): Promise<OfflinePack> {
  return apiRequest<OfflinePack>(`/tickets/event/${eventId}/offline-pack`, {}, token);
}

export function syncOfflineScans(
  token: string,
  eventId: string,
  entries: OfflineScanEntry[],
): Promise<{ synced: number; conflicts: number; errors: number }> {
  return apiRequest(
    "/tickets/sync-offline",
    { method: "POST", body: JSON.stringify({ event_id: eventId, entries }) },
    token,
  );
}

import { sha512 } from "@noble/hashes/sha2.js";
import { hashes, verify } from "@noble/ed25519";
import type { OfflinePack, ScanResultCode } from "@/api/scan";

// Sans crypto.subtle (téléphone) : SHA-512 pur JavaScript, comme le prévoit noble.
hashes.sha512 = sha512;
hashes.sha512Async = (message) => Promise.resolve(sha512(message));

const OPEN_EVENT_STATUSES = ["PUBLISHED", "TERMINATED"];
const PAYLOAD_LENGTH = 47;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export type OfflineVerdict = { result: ScanResultCode; ticketId?: string };

function fromBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const bytes: number[] = [];
  for (let i = 0; i < padded.length; i += 4) {
    const a = ALPHABET.indexOf(padded[i]);
    const b = ALPHABET.indexOf(padded[i + 1]);
    const c = padded[i + 2] === "=" ? 0 : ALPHABET.indexOf(padded[i + 2]);
    const d = padded[i + 3] === "=" ? 0 : ALPHABET.indexOf(padded[i + 3]);
    const n = (a << 18) | (b << 12) | (c << 6) | d;
    bytes.push((n >> 16) & 255);
    if (padded[i + 2] !== "=") bytes.push((n >> 8) & 255);
    if (padded[i + 3] !== "=") bytes.push(n & 255);
  }
  return Uint8Array.from(bytes);
}

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function uuid(bytes: Uint8Array): string {
  return hex(bytes).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

/** Même décision que le site quand le téléphone n'a pas le réseau. */
export async function verifyOffline(raw: string, pack: OfflinePack, at: Date = new Date()): Promise<OfflineVerdict> {
  const match = /^BTX3\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(raw.trim());
  if (!match) return { result: raw.startsWith("BTX2.") ? "EXPIRED" : "INVALID" };

  const payload = fromBase64Url(match[1]);
  const signature = fromBase64Url(match[2]);
  const version = payload[0];
  if (payload.length !== PAYLOAD_LENGTH || signature.length !== 64 || (version !== 1 && version !== 2)) {
    return { result: "INVALID" };
  }

  let authentic = false;
  try {
    authentic = verify(signature, payload, fromBase64Url(pack.public_key));
  } catch {
    return { result: "INVALID" };
  }
  if (!authentic) return { result: "INVALID" };

  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  const ticketId = uuid(payload.subarray(1, 17));
  const eventId = uuid(payload.subarray(17, 33));
  const validFrom = view.getUint32(33) * 1000;
  const periodMs = view.getUint16(37) * 1000;
  const fingerprint = hex(payload.subarray(39, 47));

  if (eventId !== pack.event.id) return { result: "WRONG_EVENT", ticketId };
  if (version === 1) {
    const tolerance = pack.tolerance_steps * periodMs;
    if (at.getTime() < validFrom - tolerance || at.getTime() >= validFrom + periodMs + tolerance) {
      return { result: "EXPIRED", ticketId };
    }
  }

  const ticket = pack.tickets.find((item) => item.id === ticketId);
  if (!ticket) return { result: "INVALID", ticketId };
  if (ticket.fingerprint !== fingerprint) return { result: "SUPERSEDED", ticketId };
  if (ticket.status === "USED") return { result: "ALREADY_USED", ticketId };
  if (ticket.status === "CANCELLED" || ticket.status === "REFUNDED") return { result: "CANCELLED", ticketId };
  if (ticket.status === "FOR_RESALE") return { result: "FOR_RESALE", ticketId };

  if (pack.event.is_hidden || !OPEN_EVENT_STATUSES.includes(pack.event.status)) {
    return { result: "EVENT_UNAVAILABLE", ticketId };
  }
  const start = new Date(pack.event.start_date).getTime();
  const end = new Date(pack.event.end_date ?? pack.event.start_date).getTime();
  if (at.getTime() < start - pack.scan_opens_before_minutes * 60_000) return { result: "TOO_EARLY", ticketId };
  if (at.getTime() > end + pack.scan_closes_after_minutes * 60_000) return { result: "TOO_LATE", ticketId };

  return { result: "SUCCESS", ticketId };
}

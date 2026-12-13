import { describe, expect, it } from "vitest";
import type { OfflinePack } from "@/lib/api/scan";
import { verifyOffline } from "@/lib/scan/offline-verify";

const NOW = new Date("2026-06-15T20:00:00.000Z");

function pack(overrides: Partial<OfflinePack> = {}): OfflinePack {
  return {
    algorithm: "Ed25519",
    public_key: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    rotation_seconds: 30,
    tolerance_steps: 1,
    scan_opens_before_minutes: 60,
    scan_closes_after_minutes: 60,
    generated_at: NOW.toISOString(),
    event: {
      id: "11111111-1111-1111-1111-111111111111",
      status: "PUBLISHED",
      is_hidden: false,
      start_date: "2026-06-15T19:00:00.000Z",
      end_date: "2026-06-15T23:00:00.000Z",
      timezone: "Europe/Paris",
    },
    tickets: [],
    ...overrides,
  };
}

function uuidBytes(id: string): Uint8Array {
  const hex = id.replace(/-/g, "");
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

function base64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

describe("vérification QR hors ligne", () => {
  it("refuse un QR inconnu et un ancien jeton BTX2", async () => {
    expect(await verifyOffline("pas-un-billet", pack())).toEqual({ result: "INVALID" });
    expect(await verifyOffline("BTX2.ancien", pack())).toEqual({ result: "EXPIRED" });
  });

  it("accepte un QR signé pour le bon événement et refuse le mauvais", async () => {
    if (!("subtle" in crypto) || typeof crypto.subtle.generateKey !== "function") return;
    let keys: CryptoKeyPair;
    try {
      keys = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
    } catch {
      return;
    }

    const ticketId = "22222222-2222-2222-2222-222222222222";
    const eventId = "11111111-1111-1111-1111-111111111111";
    const otherEvent = "33333333-3333-3333-3333-333333333333";
    const payload = new Uint8Array(47);
    payload[0] = 1;
    payload.set(uuidBytes(ticketId), 1);
    payload.set(uuidBytes(eventId), 17);
    const view = new DataView(payload.buffer);
    view.setUint32(33, Math.floor(NOW.getTime() / 1000));
    view.setUint16(37, 60);
    payload.set([1, 2, 3, 4, 5, 6, 7, 8], 39);

    const signature = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, keys.privateKey, payload));
    const raw = `BTX3.${base64Url(payload)}.${base64Url(signature)}`;
    const publicKey = base64Url(new Uint8Array(await crypto.subtle.exportKey("raw", keys.publicKey)));
    const ready = pack({
      public_key: publicKey,
      tickets: [{ id: ticketId, fingerprint: "0102030405060708", status: "VALID" }],
    });

    expect(await verifyOffline(raw, ready, NOW)).toEqual({ result: "SUCCESS", ticketId });

    payload.set(uuidBytes(otherEvent), 17);
    const wrongSignature = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, keys.privateKey, payload));
    const wrong = `BTX3.${base64Url(payload)}.${base64Url(wrongSignature)}`;
    expect(await verifyOffline(wrong, ready, NOW)).toEqual({ result: "WRONG_EVENT", ticketId });

    // QR d'un billet PDF nominatif (version 2) : valide sans rotation courte
    const pdfPayload = new Uint8Array(47);
    pdfPayload[0] = 2;
    pdfPayload.set(uuidBytes(ticketId), 1);
    pdfPayload.set(uuidBytes(eventId), 17);
    pdfPayload.set([1, 2, 3, 4, 5, 6, 7, 8], 39);
    const pdfSignature = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, keys.privateKey, pdfPayload));
    const pdfRaw = `BTX3.${base64Url(pdfPayload)}.${base64Url(pdfSignature)}`;
    expect(await verifyOffline(pdfRaw, ready, NOW)).toEqual({ result: "SUCCESS", ticketId });
  });
});

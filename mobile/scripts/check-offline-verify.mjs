import { sha512 } from "@noble/hashes/sha2.js";
import { hashes, sign, verify as nobleVerify, keygen } from "@noble/ed25519";
import { verifyOffline } from "../src/scan/offline-verify.ts";

hashes.sha512 = sha512;
hashes.sha512Async = (message) => Promise.resolve(sha512(message));

function b64url(bytes) {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function uuidBytes(uuid) {
  return Uint8Array.from(Buffer.from(uuid.replace(/-/g, ""), "hex"));
}

const eventId = "11111111-1111-4111-8111-111111111101";
const ticketId = "22222222-2222-4222-8222-222222222202";
const { secretKey, publicKey } = keygen();
const now = new Date("2026-06-15T18:00:00Z");
const validFrom = Math.floor(now.getTime() / 1000) - 30;
const period = 60;
const fingerprint = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]);
const payload = new Uint8Array(47);
payload[0] = 1;
payload.set(uuidBytes(ticketId), 1);
payload.set(uuidBytes(eventId), 17);
const view = new DataView(payload.buffer);
view.setUint32(33, validFrom);
view.setUint16(37, period);
payload.set(fingerprint, 39);
const signature = sign(payload, secretKey);
if (!nobleVerify(signature, payload, publicKey)) throw new Error("signature noble refusée");

const token = `BTX3.${b64url(payload)}.${b64url(signature)}`;
const pack = {
  algorithm: "Ed25519",
  public_key: b64url(publicKey),
  rotation_seconds: period,
  tolerance_steps: 1,
  generated_at: now.toISOString(),
  tickets: [{ id: ticketId, fingerprint: "0102030405060708", status: "VALID" }],
  event: {
    id: eventId,
    status: "PUBLISHED",
    is_hidden: false,
    start_date: "2026-06-15T18:00:00Z",
    end_date: "2026-06-15T22:00:00Z",
    timezone: "Europe/Paris",
  },
  scan_opens_before_minutes: 60,
  scan_closes_after_minutes: 30,
};

const ok = await verifyOffline(token, pack, now);
if (ok.result !== "SUCCESS" || ok.ticketId !== ticketId) {
  throw new Error(`attendu SUCCESS, reçu ${JSON.stringify(ok)}`);
}
const invalid = await verifyOffline("pas-un-qr", pack, now);
if (invalid.result !== "INVALID") throw new Error(`attendu INVALID, reçu ${invalid.result}`);
const reused = await verifyOffline(token, { ...pack, tickets: [{ ...pack.tickets[0], status: "USED" }] }, now);
if (reused.result !== "ALREADY_USED") throw new Error(`attendu ALREADY_USED, reçu ${reused.result}`);

// QR de billet PDF nominatif (version 2)
const pdfPayload = new Uint8Array(47);
pdfPayload[0] = 2;
pdfPayload.set(uuidBytes(ticketId), 1);
pdfPayload.set(uuidBytes(eventId), 17);
pdfPayload.set(fingerprint, 39);
const pdfToken = `BTX3.${b64url(pdfPayload)}.${b64url(sign(pdfPayload, secretKey))}`;
const pdfOk = await verifyOffline(pdfToken, pack, now);
if (pdfOk.result !== "SUCCESS" || pdfOk.ticketId !== ticketId) {
  throw new Error(`PDF attendu SUCCESS, reçu ${JSON.stringify(pdfOk)}`);
}
console.log("offline-verify OK");

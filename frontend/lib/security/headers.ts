// En-têtes HTTP du site (CSP, HSTS, anti-clickjacking). HSTS seulement en production :
// en local le site est servi en HTTP, et un HSTS mémorisé bloquerait le développement.

export interface SecurityHeaderOptions {
  isProduction: boolean;
  apiUrl?: string;
  realtimeUrl?: string;
  /** Adresse publique des fichiers (MinIO) : affiches, logos, justificatifs. */
  storageUrl?: string;
}

export interface SecurityHeader {
  key: string;
  value: string;
}

function originOf(value: string | undefined, fallback: string): string {
  try {
    return new URL(value || fallback).origin;
  } catch {
    return new URL(fallback).origin;
  }
}

/** http(s) → ws(s), pour autoriser Socket.IO dans connect-src. */
function websocketOrigin(httpOrigin: string): string {
  return httpOrigin.replace(/^http/, "ws");
}

/**
 * Politique CSP. `unsafe-inline` reste nécessaire : Next.js et le script de thème
 * (avant le premier rendu) injectent du JavaScript inline. Le reste est fermé
 * (objets, cadres étrangers, formulaires).
 */
export function contentSecurityPolicy(options: SecurityHeaderOptions): string {
  const apiOrigin = originOf(options.apiUrl, "http://localhost:4000");
  const realtimeOrigin = originOf(options.realtimeUrl, "http://localhost:3010");
  const storageOrigin = originOf(options.storageUrl, "http://localhost:9000");

  const scriptSrc = ["'self'", "'unsafe-inline'", "https://js.stripe.com", "https://m.stripe.network"];
  // Le serveur de dev de Next.js a besoin de eval pour le rechargement à chaud.
  if (!options.isProduction) scriptSrc.push("'unsafe-eval'");

  const connectSrc = [
    "'self'",
    apiOrigin,
    websocketOrigin(apiOrigin),
    realtimeOrigin,
    websocketOrigin(realtimeOrigin),
    "https://api.stripe.com",
    "https://m.stripe.network",
    "https://photon.komoot.io",
    "https://nominatim.openstreetmap.org",
  ];

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https://*.tile.openstreetmap.org https://unpkg.com https://*.stripe.com ${storageOrigin}`,
    "font-src 'self' data:",
    `connect-src ${[...new Set(connectSrc)].join(" ")}`,
    "frame-src https://js.stripe.com https://hooks.stripe.com https://m.stripe.network",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (options.isProduction) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

export function securityHeaders(options: SecurityHeaderOptions): SecurityHeader[] {
  const headers: SecurityHeader[] = [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(options) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=(), payment=(self)" },
    // Autorise la fenêtre OAuth (Google, Facebook) sans ouvrir le site aux popups tierces.
    { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  ];

  if (options.isProduction) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    });
  }

  return headers;
}

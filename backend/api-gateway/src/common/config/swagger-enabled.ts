/**
 * Documentation Swagger (/api/docs) exposée ou non.
 *
 * SWAGGER_ENABLED « true » ou « false » décide explicitement. Sans cette variable, Swagger est
 * actif partout sauf en production (NODE_ENV=production) : la carte complète de l'API, routes
 * d'administration comprises, n'a pas à être publiée.
 */
export function isSwaggerEnabled(env: { SWAGGER_ENABLED?: string; NODE_ENV?: string }): boolean {
  const explicit = env.SWAGGER_ENABLED?.trim().toLowerCase();
  if (explicit === "true") return true;
  if (explicit === "false") return false;
  return env.NODE_ENV !== "production";
}

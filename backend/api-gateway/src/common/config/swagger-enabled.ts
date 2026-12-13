/**
 * Documentation Swagger (/api/docs) exposée ou non.
 *
 * SWAGGER_ENABLED « true » ou « false » décide explicitement. Sans cette variable, Swagger est
 * actif partout sauf en production (NODE_ENV=production) : la carte complète de l'API, routes
 * d'administration comprises, n'a pas à être publiée.
 */
export function isSwaggerEnabled(environment: { SWAGGER_ENABLED?: string; NODE_ENV?: string }): boolean {
  const explicitSetting = environment.SWAGGER_ENABLED?.trim().toLowerCase();
  if (explicitSetting === "true") return true;
  if (explicitSetting === "false") return false;
  return environment.NODE_ENV !== "production";
}

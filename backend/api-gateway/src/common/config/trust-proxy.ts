/**
 * Valeur Express « trust proxy » lue depuis TRUST_PROXY.
 *
 * Absente ou « false » : aucun proxy de confiance, l'IP est celle de la connexion. C'est le défaut,
 * car faire confiance à X-Forwarded-For sans proxy permettrait à chacun de choisir son IP et de
 * contourner la limitation de débit.
 * Nombre (ex. « 1 » derrière Caddy) : nombre de proxys de confiance devant la passerelle.
 * Autre texte : liste d'adresses ou de sous-réseaux de confiance (ex. « loopback, 172.16.0.0/12 »).
 */
export function parseTrustProxy(rawSetting: string | undefined): number | string | false {
  const trustProxySetting = rawSetting?.trim();
  if (!trustProxySetting || trustProxySetting.toLowerCase() === "false") return false;
  // « true » ferait confiance à n'importe quel X-Forwarded-For : refusé, il faut un nombre de proxys.
  if (trustProxySetting.toLowerCase() === "true") {
    throw new Error("TRUST_PROXY=true est refusé : indiquez le nombre de proxys devant la passerelle (ex. 1).");
  }
  if (/^\d+$/.test(trustProxySetting)) return Number(trustProxySetting);
  return trustProxySetting;
}

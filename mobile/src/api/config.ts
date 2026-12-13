import Constants from "expo-constants";

// Sur un téléphone, localhost désigne le téléphone, pas le PC.
// En développement, on reprend l'adresse déjà utilisée par Metro (exp://192.168.x.x:8081).
// Forcer une adresse : EXPO_PUBLIC_API_URL=http://<ip-du-pc>:4000/api/v1
// Émulateur Android : EXPO_PUBLIC_API_URL=http://10.0.2.2:4000/api/v1
function devMachineHost(): string | null {
  const candidates = [Constants.expoConfig?.hostUri, Constants.experienceUrl, Constants.linkingUri];
  for (const value of candidates) {
    const match = value?.match(/(\d{1,3}(?:\.\d{1,3}){3})/);
    if (match) return match[1];
  }
  return null;
}

const devHost = devMachineHost();

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  (devHost ? `http://${devHost}:4000/api/v1` : "http://localhost:4000/api/v1");

// Service temps réel (ventes et entrées en direct), sur la même machine que l'API en développement.
// Forcer une adresse : EXPO_PUBLIC_REALTIME_URL=http://<ip-du-pc>:3010
export const REALTIME_URL =
  process.env.EXPO_PUBLIC_REALTIME_URL ?? (devHost ? `http://${devHost}:3010` : "http://localhost:3010");

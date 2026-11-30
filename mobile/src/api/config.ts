// Même API que le site. Sur un téléphone réel, localhost désigne le téléphone :
// EXPO_PUBLIC_API_URL=http://<ip-du-pc>:4000/api/v1
// L'émulateur Android atteint la machine hôte via http://10.0.2.2:4000/api/v1.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

import { msg } from "@/lib/i18n/translate";
// Un billet revendu l'est toujours à son prix initial (anti-spéculation) —
// imposé côté serveur (backend/ticket-service/src/resale/ticket-resale.service.ts).
export const resaleNote = msg(
  "Billets revendus à leur prix initial — la revente à profit n'est pas autorisée sur BilleTix.",
);

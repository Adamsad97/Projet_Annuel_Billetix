import { msg } from "@/lib/i18n/translate";
// Catégories d'événements : libellés, filtres et styles d'affichage.

export type EventCategory = "Concert" | "Festival" | "Théâtre" | "Sport" | "Conférence" | "Danse" | "Autre";

// Bandeau d'événement en teinte unie par catégorie.
export const apiCategoryMeta: Record<string, { label: EventCategory; emoji: string; band: string }> = {
  CONCERT: {
    label: msg("Concert"),
    emoji: "🎧",
    band: "bg-gradient-to-br from-violet-600 via-fuchsia-600 to-rose-500",
  },
  THEATRE: { label: msg("Théâtre"), emoji: "🎭", band: "bg-gradient-to-br from-rose-700 via-red-600 to-amber-500" },
  DANSE: { label: msg("Danse"), emoji: "💃", band: "bg-gradient-to-br from-pink-500 via-rose-500 to-orange-400" },
  FESTIVAL: {
    label: msg("Festival"),
    emoji: "🎪",
    band: "bg-gradient-to-br from-orange-500 via-amber-500 to-yellow-400",
  },
  CONFERENCE: {
    label: msg("Conférence"),
    emoji: "💡",
    band: "bg-gradient-to-br from-sky-600 via-blue-600 to-indigo-600",
  },
  SPORT: { label: msg("Sport"), emoji: "⚽", band: "bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-500" },
  AUTRE: { label: msg("Autre"), emoji: "✨", band: "bg-gradient-to-br from-slate-700 via-slate-600 to-zinc-500" },
};

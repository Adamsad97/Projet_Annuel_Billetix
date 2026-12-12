"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { buttonClass } from "@/components/ui/button";
import { msg, t } from "@/lib/i18n/translate";

const iconProps = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const ICONS: Record<string, ReactNode> = {
  events: (
    <svg {...iconProps}>
      <rect x="3" y="4.5" width="18" height="16" rx="2.5" />
      <path d="M3 9.5h18M8 2.5v4M16 2.5v4" />
    </svg>
  ),
  finances: (
    <svg {...iconProps}>
      <path d="M4 19V10M10 19V5M16 19v-6M22 19H2" />
    </svg>
  ),
  payments: (
    <svg {...iconProps}>
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
      <path d="M2.5 10h19M6.5 15h4" />
    </svg>
  ),
  profile: (
    <svg {...iconProps}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </svg>
  ),
};

// La fiche d'un événement et la création relèvent de « Mes événements ».
const ORGANIZER_LINKS = [
  {
    href: "/dashboard",
    icon: "events",
    label: msg("Mes événements"),
    matches: (path: string) => path === "/dashboard" || path.startsWith("/dashboard/evenements"),
  },
  {
    href: "/dashboard/finances",
    icon: "finances",
    label: msg("Finances"),
    matches: (path: string) => path.startsWith("/dashboard/finances"),
  },
  {
    href: "/dashboard/paiements",
    icon: "payments",
    label: msg("Paiements"),
    matches: (path: string) => path.startsWith("/dashboard/paiements"),
  },
  {
    href: "/dashboard/profil",
    icon: "profile",
    label: msg("Profil public"),
    matches: (path: string) => path.startsWith("/dashboard/profil"),
  },
];

/** Menu de l'espace organisateur : colonne à gauche sur grand écran, onglets défilants en haut de page sinon. */
export function OrganizerSidebar() {
  const pathname = usePathname();
  const onCreatePage = pathname === "/creer-evenement";

  const links = (layout: "column" | "strip") =>
    ORGANIZER_LINKS.map((link) => {
      const active = link.matches(pathname);
      const base =
        layout === "column"
          ? "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors"
          : "flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition-colors";
      return (
        <Link
          key={link.href}
          href={link.href}
          aria-current={active ? "page" : undefined}
          className={`${base} ${active ? "bg-brand/10 text-brand" : "text-ink-4 hover:bg-hairline-1 hover:text-ink-1"}`}
        >
          {ICONS[link.icon]}
          {t(link.label)}
        </Link>
      );
    });

  return (
    <>
      <nav
        aria-label={t("Espace organisateur")}
        className="flex gap-1 overflow-x-auto border-b border-hairline-2 px-4 py-2.5 [scrollbar-width:none] lg:hidden"
      >
        {links("strip")}
      </nav>

      <aside className="hidden w-64 shrink-0 border-r border-hairline-2 lg:block">
        <div className="sticky top-0 flex flex-col gap-6 px-4 py-8">
          <p className="px-3 text-xs font-semibold uppercase tracking-wider text-ink-6">{t("Espace organisateur")}</p>
          {onCreatePage ? null : (
            <Link href="/creer-evenement" className={buttonClass("primary", "rounded-xl px-4 py-2.5 text-sm")}>
              {t("+ Créer un événement")}
            </Link>
          )}
          <nav aria-label={t("Espace organisateur")} className="flex flex-col gap-1">
            {links("column")}
          </nav>
        </div>
      </aside>
    </>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonClass } from "@/components/ui/button";
import { NavIcon } from "@/components/ui/nav-icon";
import { msg, t } from "@/lib/i18n/translate";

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
          <NavIcon name={link.icon} />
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

"use client";

// Session lue en useEffect pour que le premier rendu client corresponde au HTML serveur.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "@/lib/auth/logout";
import { getStoredUser } from "@/lib/auth/session";
import type { AuthUser, UserRole } from "@/lib/api/auth";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Logo } from "@/components/layout/logo";
import { PreviewSwitcher } from "@/components/admin/preview-switcher";
import { effectiveRole, isAdminRole, isPreviewActive, PREVIEW_CHANGED_EVENT } from "@/lib/auth/preview";
import { buttonClass } from "@/components/ui/button";
import { LanguageSelect } from "@/components/layout/language-select";
import { useT } from "@/lib/i18n/provider";
import { msg } from "@/lib/i18n/translate";

// Onglets par rôle ; allowGuest les montre sans connexion, roles s'applique une fois connecté.
const navLinks: Array<{ href: string; label: string; allowGuest?: boolean; roles: UserRole[] }> = [
  { href: "/evenements", label: msg("Événements"), allowGuest: true, roles: ["BUYER"] },
  // Revente réservée aux acheteurs connectés : plus visible des visiteurs.
  { href: "/revente", label: msg("Revente"), roles: ["BUYER"] },
  { href: "/profil/billets", label: msg("Mes billets"), roles: ["BUYER"] },
  { href: "/dashboard", label: msg("Dashboard"), roles: ["ORGANIZER"] },
  // ORGANIZER scanne ses propres événements (vérifié côté gateway via
  // event.get), AGENT c'est son seul métier sur la plateforme.
  { href: "/scan", label: msg("Scan"), roles: ["ORGANIZER", "AGENT"] },
  { href: "/profil", label: msg("Profil"), roles: ["BUYER", "ORGANIZER", "AGENT", "ADMIN", "SUPER_ADMIN"] },
  { href: "/admin", label: msg("Back-office"), roles: ["ADMIN", "SUPER_ADMIN"] },
];

export function Navbar({ active = "/evenements" }: { active?: string }) {
  const router = useRouter();
  const t = useT();
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);

  // Rendu recalculé quand l'admin entre ou sort du mode aperçu.
  const [, setPreviewVersion] = useState(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(getStoredUser());
    const onPreview = () => setPreviewVersion((version) => version + 1);
    window.addEventListener(PREVIEW_CHANGED_EVENT, onPreview);
    return () => window.removeEventListener(PREVIEW_CHANGED_EVENT, onPreview);
  }, []);

  // Révoque aussi la session côté serveur (cf. lib/auth/logout.ts).
  async function handleLogout() {
    await logout();
    setUser(null);
    router.push("/");
  }

  // Rôle affiché : celui prévisualisé par un admin, sinon le vrai.
  const role = effectiveRole(user);
  const isRealAdmin = isAdminRole(user?.role);
  const visibleLinks = navLinks.filter((link) =>
    user && role ? link.roles.includes(role) : (link.allowGuest ?? false),
  );

  return (
    <header className="sticky top-0 z-50 border-b border-hairline-2 bg-header/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link href={user?.role === "AGENT" ? "/scan" : "/"} className="shrink-0">
          <Logo />
        </Link>

        <nav aria-label={t("Navigation principale")} className="hidden items-center gap-1 md:flex">
          {visibleLinks.map((link) => {
            const isActive = link.href === active;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={
                  isActive
                    ? "rounded-full bg-blue-600/20 px-4 py-2 text-sm font-medium text-accent ring-1 ring-inset ring-blue-500/40"
                    : "rounded-full px-4 py-2 text-sm font-medium text-ink-3 transition-colors hover:text-ink-1"
                }
              >
                {t(link.label)}
              </Link>
            );
          })}
        </nav>

        <details className="relative md:hidden">
          <summary className="cursor-pointer list-none rounded-full px-3 py-2 text-sm font-medium text-ink-3 [&::-webkit-details-marker]:hidden">
            {t("Menu")}
          </summary>
          <nav
            aria-label={t("Navigation principale")}
            className="absolute left-0 top-12 z-50 flex min-w-52 flex-col rounded-xl border border-hairline-2 bg-card p-2 shadow-xl"
          >
            {visibleLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-lg px-3 py-2 text-sm font-medium text-ink-2 hover:bg-hairline-1 hover:text-ink-1"
              >
                {t(link.label)}
              </Link>
            ))}
          </nav>
        </details>

        <div className="flex items-center gap-1.5 sm:gap-3">
          <LanguageSelect />
          <ThemeToggle />
          {isRealAdmin && !isPreviewActive() ? (
            <span className="hidden lg:inline-flex">
              <PreviewSwitcher />
            </span>
          ) : null}
          {user === undefined ? null : user ? (
            <>
              {/* Masqué pour un admin : le lien « Back-office » suffit. */}
              {user.role !== "ADMIN" && user.role !== "SUPER_ADMIN" ? (
                <Link href="/profil" className="hidden text-sm font-medium text-ink-3 hover:text-ink-1 sm:block">
                  {user.first_name}
                </Link>
              ) : null}
              <button
                type="button"
                onClick={handleLogout}
                className={buttonClass("secondary", "whitespace-nowrap rounded-full px-3 py-2 text-sm sm:px-4")}
              >
                {t("Déconnexion")}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/connexion"
                className={buttonClass("secondary", "whitespace-nowrap rounded-full px-3 py-2 text-sm sm:px-4")}
              >
                {t("Connexion")}
              </Link>
              <Link
                href="/inscription"
                className={buttonClass(
                  "primary",
                  "whitespace-nowrap rounded-full px-3 py-2 text-sm max-[399px]:hidden sm:px-4",
                )}
              >
                {t("S'inscrire")}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

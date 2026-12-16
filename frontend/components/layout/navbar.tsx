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
                    ? "rounded-full bg-hairline-2 px-4 py-2 text-sm font-semibold text-ink-1"
                    : "rounded-full px-4 py-2 text-sm font-medium text-ink-3 transition-colors hover:bg-hairline-1 hover:text-ink-1"
                }
              >
                {t(link.label)}
              </Link>
            );
          })}
        </nav>

        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          {/* Sur mobile, langue et thème passent dans le menu pour que la barre tienne dans l'écran. */}
          <span className="hidden items-center gap-3 md:flex">
            <LanguageSelect />
            <ThemeToggle />
          </span>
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
                  "hidden whitespace-nowrap rounded-full px-3 py-2 text-sm sm:inline-flex sm:px-4",
                )}
              >
                {t("S'inscrire")}
              </Link>
            </>
          )}

          <details className="group relative md:hidden">
            <summary
              aria-label={t("Menu")}
              title={t("Menu")}
              className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-full border border-hairline-2 text-ink-2 transition-colors hover:border-hairline-4 hover:text-ink-1 [&::-webkit-details-marker]:hidden"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path className="group-open:hidden" d="M4 7h16M4 12h16M4 17h16" />
                <path className="hidden group-open:block" d="M6 6l12 12M18 6 6 18" />
              </svg>
            </summary>
            <div className="absolute right-0 top-12 z-50 flex w-64 max-w-[calc(100vw-2rem)] flex-col gap-1 rounded-xl border border-hairline-2 bg-card p-2 shadow-xl">
              <nav aria-label={t("Navigation principale")} className="flex flex-col">
                {visibleLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={
                      link.href === active
                        ? "rounded-lg bg-hairline-1 px-3 py-2.5 text-sm font-semibold text-ink-1"
                        : "rounded-lg px-3 py-2.5 text-sm font-medium text-ink-2 hover:bg-hairline-1 hover:text-ink-1"
                    }
                  >
                    {t(link.label)}
                  </Link>
                ))}
              </nav>
              {user === null ? (
                <Link
                  href="/inscription"
                  className={buttonClass("primary", "mt-1 justify-center rounded-lg px-3 py-2.5 text-sm sm:hidden")}
                >
                  {t("S'inscrire")}
                </Link>
              ) : null}
              <div className="mt-1 flex items-center justify-between gap-3 border-t border-hairline-2 px-3 pt-3 pb-1">
                <span className="text-xs font-medium uppercase tracking-wide text-ink-5">{t("Affichage")}</span>
                <span className="flex items-center gap-2">
                  <LanguageSelect />
                  <ThemeToggle />
                </span>
              </div>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}

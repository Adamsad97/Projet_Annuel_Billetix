"use client";

// Bug corrigé : affichait une identité factice codée en dur ("Adama Diawara",
// diawaraad97@gmail.com), quel que soit le compte réellement connecté.

import Link from "next/link";
import { useEffect, useState } from "react";
import { getStoredUser } from "@/lib/auth/session";
import type { AuthUser } from "@/lib/api/auth";
import { buttonClass } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { t, msg } from "@/lib/i18n/translate";

const roleLabels: Record<AuthUser["role"], string> = {
  BUYER: msg("Acheteur"),
  ORGANIZER: msg("Organisateur"),
  ADMIN: msg("Administrateur"),
  AGENT: msg("Agent de contrôle"),
  SUPER_ADMIN: msg("Super-administrateur"),
};

const roleStyles: Record<AuthUser["role"], string> = {
  BUYER: "bg-teal-500/15 text-teal-300 ring-1 ring-inset ring-teal-500/30",
  ORGANIZER: "bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/30",
  ADMIN: "bg-rose-500/15 text-rose-300 ring-1 ring-inset ring-rose-500/30",
  AGENT: "bg-teal-500/15 text-teal-300 ring-1 ring-inset ring-teal-500/30",
  SUPER_ADMIN: "bg-indigo-500/15 text-indigo-300 ring-1 ring-inset ring-indigo-500/30",
};

/** Bannière du profil : couverture aux couleurs de la marque, identité, puis chiffres clés facultatifs. */
export function ProfileHeader({ children }: { children?: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(getStoredUser());
  }, []);

  if (user === undefined) {
    return <div className="mb-8 h-48 animate-pulse rounded-3xl bg-hairline-1" />;
  }

  if (!user) {
    return <p className="mb-8 text-sm text-ink-5">{t("Connectez-vous pour voir votre profil.")}</p>;
  }

  return (
    <section className="mb-8 overflow-hidden rounded-3xl border border-hairline-2 bg-card shadow-xl shadow-black/10">
      <div
        aria-hidden="true"
        className="relative h-28 overflow-hidden bg-gradient-to-r from-brand via-orange-500 to-amber-400 sm:h-32"
      >
        <span className="absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/15" />
        <span className="absolute -bottom-20 right-40 h-40 w-40 rounded-full bg-black/10" />
        <span className="absolute inset-0 bg-[radial-gradient(circle_at_20%_120%,rgb(255_255_255/0.25),transparent_45%)]" />
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4 px-6 pb-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-5">
          <span className="relative z-10 -mt-12 w-fit rounded-full ring-4 ring-card">
            <Avatar firstName={user.first_name} lastName={user.last_name} size="xl" />
          </span>
          <div className="min-w-0 sm:pt-3">
            <h1 className="text-2xl font-extrabold tracking-tight text-ink-1">
              {user.first_name} {user.last_name}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-5">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${roleStyles[user.role]}`}>
                {t(roleLabels[user.role])}
              </span>
              <span>{user.email}</span>
            </div>
          </div>
        </div>

        {/* Agent : rien à modifier (identité fixée, pas d'adresse de facturation). */}
        {user.role === "AGENT" ? null : (
          <Link
            href="/profil/modifier"
            className={buttonClass("secondary", "mt-3 flex items-center gap-2 rounded-full px-4 py-2 text-sm")}
          >
            {t("✏️ Modifier")}
          </Link>
        )}
      </div>

      {children ? <div className="border-t border-hairline-2">{children}</div> : null}
    </section>
  );
}

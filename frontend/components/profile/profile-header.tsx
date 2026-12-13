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

/** En-tête du profil, sans encadré : avatar, salutation, email et rôle, puis chiffres clés facultatifs. */
export function ProfileHeader({ children }: { children?: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(getStoredUser());
  }, []);

  if (user === undefined) {
    return <div className="mb-8 h-16 animate-pulse rounded-2xl bg-hairline-1" />;
  }

  if (!user) {
    return <p className="mb-8 text-sm text-ink-5">{t("Connectez-vous pour voir votre profil.")}</p>;
  }

  return (
    <section className="mb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar firstName={user.first_name} lastName={user.last_name} size="lg" />
          <div className="min-w-0">
            <h1 className="truncate text-3xl font-extrabold tracking-tight text-ink-1">
              {t("Bonjour {value}", { value: user.first_name })}
            </h1>
            <p className="mt-0.5 truncate text-sm text-ink-5">
              {user.email} · {t(roleLabels[user.role])}
            </p>
          </div>
        </div>

        {/* Agent : rien à modifier (identité fixée, pas d'adresse de facturation). */}
        {user.role === "AGENT" ? null : (
          <Link href="/profil/modifier" className={buttonClass("secondary", "rounded-full px-4 py-2 text-sm")}>
            {t("Modifier le profil")}
          </Link>
        )}
      </div>

      {children ? <div className="mt-6">{children}</div> : null}
    </section>
  );
}

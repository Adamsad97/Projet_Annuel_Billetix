"use client";

import Link from "next/link";
import { PendingCountBadge } from "@/components/admin/pending-count-badge";
import { adminNavSections } from "@/lib/constants/admin";
import { t } from "@/lib/i18n/translate";
import { NavIcon } from "@/components/ui/nav-icon";

/** Liens de l'espace admin, partagés par le menu latéral et le menu mobile. */
function AdminNav({ active }: { active: string }) {
  return (
    <nav aria-label={t("Administration")} className="flex flex-col gap-6">
      {adminNavSections.map((section) => (
        <div key={section.id}>
          <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-ink-6">{t(section.label)}</p>
          <div className="flex flex-col gap-1">
            {section.items.map((item) => {
              const isActive = item.href === active;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={
                    isActive
                      ? "flex items-center justify-between gap-2 rounded-xl bg-brand/10 px-3 py-2 text-sm font-medium text-brand"
                      : "flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium text-ink-4 transition-colors hover:bg-hairline-1 hover:text-ink-1"
                  }
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <NavIcon name={item.id} />
                    <span className="truncate">{t(item.label)}</span>
                  </span>
                  {item.id === "cancellations" ? <PendingCountBadge counter="cancellations" /> : null}
                  {item.id === "kyc" ? <PendingCountBadge counter="kyc" /> : null}
                  {item.id === "payouts" ? <PendingCountBadge counter="payouts" /> : null}
                  {item.badge ? (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-xs font-bold text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

/** Menu admin : colonne latérale sur grand écran, bouton dépliant sur mobile et tablette. */
export function AdminSidebar({ active = "/admin" }: { active?: string }) {
  return (
    <>
      <details className="border-b border-hairline-1 px-4 py-3 lg:hidden">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-ink-2 hover:bg-hairline-1">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
          {t("Menu d'administration")}
        </summary>
        <div className="pt-3">
          <AdminNav active={active} />
        </div>
      </details>
      <aside className="hidden w-64 shrink-0 border-r border-hairline-2 lg:block">
        <div className="sticky top-0 px-4 py-8">
          <AdminNav active={active} />
        </div>
      </aside>
    </>
  );
}

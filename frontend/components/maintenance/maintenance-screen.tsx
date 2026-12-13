"use client";

// Écran affiché aux visiteurs pendant la maintenance : message de l'admin, retour prévu et vérification automatique.

import { useEffect, useState } from "react";
import { Logo } from "@/components/layout/logo";
import { MaintenanceComputer } from "@/components/maintenance/maintenance-computer";
import { LanguageSelect } from "@/components/layout/language-select";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { buttonClass } from "@/components/ui/button";
import { fullDateTime } from "@/lib/format/dates";
import { remainingUntil, type MaintenanceState } from "@/lib/maintenance/maintenance";
import { t } from "@/lib/i18n/translate";

// Rafraîchissement du temps restant affiché (réglage d'interface).
const CLOCK_TICK_MILLISECONDS = 30_000;

export function MaintenanceScreen({
  state,
  checking,
  onRetry,
}: {
  state: MaintenanceState;
  /** Vérification de l'état en cours (bouton « Actualiser »). */
  checking: boolean;
  onRetry: () => void;
}) {
  // Heure lue après le montage : la date et le temps restant dépendent du fuseau du navigateur.
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, CLOCK_TICK_MILLISECONDS);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="relative isolate flex min-h-dvh flex-1 flex-col bg-page">
      {/* Halo unique et discret de la marque. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[480px] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,color-mix(in_oklab,var(--color-brand)_14%,transparent),transparent)]"
      />

      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 pt-6">
        <Logo />
        <div className="flex items-center gap-2">
          <LanguageSelect />
          <ThemeToggle />
        </div>
      </header>

      <main
        id="contenu"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-6 py-12 text-center"
      >
        <MaintenanceComputer />

        <h1 className="mt-10 text-balance text-3xl font-bold tracking-tight text-ink-1 sm:text-4xl">
          {t("Maintenance en cours")}
        </h1>
        <p className="mt-3 text-base text-ink-4">{t("Merci de revenir ultérieurement.")}</p>
        {/* Message de l'admin, seulement s'il en a écrit un. */}
        {state.message ? (
          <p className="mt-4 max-w-xl whitespace-pre-line text-pretty text-[15px] leading-relaxed text-ink-4 sm:text-base">
            {state.message}
          </p>
        ) : null}

        <div className="mt-7 flex flex-wrap items-center justify-center gap-2 text-sm">
          <span className="inline-flex items-center gap-2 rounded-full border border-hairline-2 bg-card px-3.5 py-1.5 font-medium text-ink-2">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full rounded-full bg-warning opacity-60 motion-safe:animate-ping" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-warning" />
            </span>
            {t("Intervention en cours")}
          </span>
          {state.endAt && now !== null ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline-2 bg-card px-3.5 py-1.5 text-ink-3">
              {t("Retour prévu :")}
              <span className="font-medium text-ink-1">{fullDateTime.format(new Date(state.endAt))}</span>
              <span className="text-ink-5">· {remainingLabel(state.endAt, now)}</span>
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onRetry}
          disabled={checking}
          className={buttonClass("secondary", "mt-8 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm")}
        >
          <span className={checking ? "motion-safe:animate-spin" : ""}>
            <RefreshIcon />
          </span>
          {checking ? t("Vérification…") : t("Actualiser")}
        </button>
      </main>

      <footer className="px-6 pb-6 text-center text-xs text-ink-6">© {new Date().getFullYear()} BilleTix</footer>
    </div>
  );
}

/** « dans 2 h 15 min », ou réouverture imminente une fois l'heure passée. */
function remainingLabel(endAt: string, now: number): string {
  const remaining = remainingUntil(endAt, now);
  if (!remaining) return t("Réouverture imminente");
  if (remaining.days > 0) return t("dans {days} j {hours} h", { days: remaining.days, hours: remaining.hours });
  if (remaining.hours > 0) {
    return t("dans {hours} h {minutes} min", { hours: remaining.hours, minutes: remaining.minutes });
  }
  return t("dans {minutes} min", { minutes: remaining.minutes });
}

function RefreshIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  );
}

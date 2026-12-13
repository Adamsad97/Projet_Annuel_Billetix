"use client";

import { msg, t } from "@/lib/i18n/translate";

const TRUST_POINTS = [
  { icon: "🔒", label: msg("Paiement sécurisé") },
  { icon: "🎟️", label: msg("QR code infalsifiable") },
  { icon: "🔁", label: msg("Revente encadrée") },
] as const;

/** En-tête de l'accueil : accroche, halo de marque et garanties en une ligne. */
export function Hero() {
  return (
    <section className="relative isolate overflow-hidden px-6 pb-12 pt-20 text-center sm:pt-24">
      {/* Halos décoratifs et trame discrète. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-[-12rem] h-[28rem] w-[48rem] -translate-x-1/2 rounded-full bg-brand/20 blur-[120px]" />
        <div className="absolute right-[8%] top-24 h-64 w-64 rounded-full bg-blue-500/15 blur-[100px]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(127_127_127/0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgb(127_127_127/0.07)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)]" />
      </div>

      <div className="relative mx-auto flex max-w-4xl flex-col items-center gap-6">
        <span className="inline-flex items-center gap-2 rounded-full border border-hairline-3 bg-card/60 px-4 py-1.5 text-sm font-medium text-ink-3 backdrop-blur">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          {t("Plateforme de billetterie sécurisée")}
        </span>

        <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-ink-1 sm:text-6xl">
          {t("Votre prochain événement")}
          <br />
          <span className="bg-gradient-to-r from-brand via-orange-400 to-amber-300 bg-clip-text text-transparent">
            {t("commence ici")}
          </span>
        </h1>

        <p className="max-w-xl text-lg text-ink-4">
          {t("Concerts, festivals, spectacles près de chez vous. Paiement sécurisé.")}
        </p>

        <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-ink-4">
          {TRUST_POINTS.map((point) => (
            <li key={point.label} className="inline-flex items-center gap-2">
              <span aria-hidden="true">{point.icon}</span>
              {t(point.label)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

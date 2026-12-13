"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Navbar } from "@/components/layout/navbar";
import { SiteFooter } from "@/components/layout/site-footer";
import { cardClass } from "@/components/ui/card";
import { t, msg } from "@/lib/i18n/translate";

const LEGAL_DOCUMENTS = [
  { href: "/cgu", label: msg("Conditions d'utilisation") },
  { href: "/cgv", label: msg("Conditions de vente") },
  { href: "/confidentialite", label: msg("Confidentialité") },
  { href: "/cookies", label: msg("Cookies") },
  { href: "/mentions-legales", label: msg("Mentions légales") },
];

interface TableOfContentsEntry {
  id: string;
  title: string;
}

/** « 3. Billets et paiement » → numéro « 3 » et titre « Billets et paiement ». */
function splitNumberedTitle(title: string): { number: string | null; label: string } {
  const numberedTitle = /^(\d+)\.\s+(.*)$/.exec(title);
  return numberedTitle ? { number: numberedTitle[1], label: numberedTitle[2] } : { number: null, label: title };
}

function anchorFromTitle(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function LegalPage({
  title,
  updatedLabel,
  intro,
  children,
}: {
  title: string;
  updatedLabel: string;
  intro?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const contentRef = useRef<HTMLDivElement>(null);
  const [tableOfContents, setTableOfContents] = useState<TableOfContentsEntry[]>([]);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);

  // Sommaire lu dans la page rendue : chaque LegalSection y figure d'elle-même.
  useEffect(() => {
    const sections = Array.from(contentRef.current?.querySelectorAll<HTMLElement>("[data-legal-section]") ?? []);
    setTableOfContents(sections.map((section) => ({ id: section.id, title: section.dataset.legalSection ?? "" })));
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntry = entries.find((entry) => entry.isIntersecting);
        if (visibleEntry) setActiveSectionId(visibleEntry.target.id);
      },
      { rootMargin: "-20% 0px -70% 0px" },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [children]);

  const tableOfContentsLinks = tableOfContents.map((entry) => {
    const { number, label } = splitNumberedTitle(entry.title);
    const isActive = entry.id === activeSectionId;
    return (
      <li key={entry.id}>
        <a
          href={`#${entry.id}`}
          aria-current={isActive ? "location" : undefined}
          className={`flex gap-2.5 rounded-lg border-l-2 px-3 py-1.5 text-sm transition-colors ${
            isActive
              ? "border-brand bg-brand/10 font-medium text-ink-1"
              : "border-transparent text-ink-4 hover:bg-hairline-1 hover:text-ink-2"
          }`}
        >
          {number ? <span className="w-4 shrink-0 tabular-nums text-ink-5">{number}</span> : null}
          <span>{label}</span>
        </a>
      </li>
    );
  });

  return (
    <div className="flex flex-1 flex-col bg-page">
      <div className="print:hidden">
        <Navbar />
      </div>

      <header className="relative overflow-hidden border-b border-hairline-2">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-brand/15 blur-3xl print:hidden"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-10 h-56 w-56 rounded-full bg-blue-500/10 blur-3xl print:hidden"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-brand/50 to-transparent"
        />

        <div className="relative mx-auto max-w-6xl px-4 pb-8 pt-14 sm:px-6 sm:pt-16">
          <span className="inline-flex items-center gap-2 rounded-full bg-brand/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-brand ring-1 ring-inset ring-brand/30">
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            {t("Informations légales")}
          </span>

          <h1 className="mt-5 max-w-3xl text-3xl font-extrabold tracking-tight text-ink-1 sm:text-4xl">{title}</h1>
          {intro ? <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink-4">{intro}</p> : null}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-card px-3.5 py-1.5 text-xs font-medium text-ink-3 ring-1 ring-inset ring-hairline-2">
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M16 3v4M8 3v4M3 10h18" />
              </svg>
              {t("Dernière mise à jour : {updatedLabel}", { updatedLabel })}
            </span>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-ink-4 ring-1 ring-inset ring-hairline-2 transition-colors hover:bg-hairline-1 hover:text-ink-1 print:hidden"
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="7" rx="1" />
              </svg>
              {t("Imprimer")}
            </button>
          </div>

          <nav
            aria-label={t("Documents légaux")}
            className="-mx-4 mt-8 overflow-x-auto px-4 print:hidden sm:mx-0 sm:px-0"
          >
            <ul className="flex w-max gap-2">
              {LEGAL_DOCUMENTS.map((document) => {
                const isCurrent = pathname === document.href;
                return (
                  <li key={document.href}>
                    <Link
                      href={document.href}
                      aria-current={isCurrent ? "page" : undefined}
                      className={`block whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                        isCurrent
                          ? "bg-ink-1 text-page"
                          : "bg-card text-ink-4 ring-1 ring-inset ring-hairline-2 hover:text-ink-1"
                      }`}
                    >
                      {t(document.label)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </header>

      <main
        id="contenu"
        tabIndex={-1}
        className="mx-auto grid w-full max-w-6xl flex-1 gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:py-14"
      >
        {tableOfContents.length > 1 ? (
          <aside className="print:hidden">
            <details className={cardClass("group p-2 lg:hidden")}>
              <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-sm font-semibold text-ink-1">
                {t("Sommaire")}
                <span aria-hidden="true" className="text-ink-5 transition-transform group-open:rotate-180">
                  ▾
                </span>
              </summary>
              <ul className="mt-1 flex flex-col gap-0.5 pb-1">{tableOfContentsLinks}</ul>
            </details>

            <nav aria-label={t("Sommaire")} className="sticky top-24 hidden lg:block">
              <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-ink-5">{t("Sommaire")}</p>
              <ul className="flex flex-col gap-0.5">{tableOfContentsLinks}</ul>
            </nav>
          </aside>
        ) : (
          <div className="hidden lg:block" />
        )}

        <div className="min-w-0">
          <div ref={contentRef} className="flex flex-col gap-4">
            {children}
          </div>

          <div className="relative mt-10 overflow-hidden rounded-2xl border border-hairline-1 bg-card p-6 print:hidden sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand/15 blur-3xl"
            />
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-base font-bold text-ink-1">{t("Une question sur ce document ?")}</p>
                <p className="mt-1 text-sm text-ink-4">
                  {t("Notre équipe vous répond généralement sous 24h ouvrées.")}
                </p>
              </div>
              <Link
                href="/contact"
                className="inline-flex shrink-0 items-center justify-center rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                {t("Nous contacter")} →
              </Link>
            </div>
          </div>
        </div>
      </main>

      <div className="print:hidden">
        <SiteFooter />
      </div>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  const { number, label } = splitNumberedTitle(title);
  return (
    <section
      id={anchorFromTitle(title)}
      data-legal-section={title}
      className={cardClass(
        "scroll-mt-28 p-5 transition-colors hover:border-hairline-3 sm:p-7 print:border-0 print:p-0",
      )}
    >
      <h2 className="flex items-center gap-3 text-lg font-bold text-ink-1">
        {number ? (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-sm font-bold tabular-nums text-brand ring-1 ring-inset ring-brand/25">
            {number}
          </span>
        ) : (
          <span aria-hidden="true" className="h-6 w-1 shrink-0 rounded-full bg-gradient-to-b from-brand to-brand/30" />
        )}
        {label}
      </h2>
      <div className="mt-3 flex flex-col gap-3 text-[0.94rem] leading-relaxed text-ink-4 [&_a]:font-medium">
        {children}
      </div>
    </section>
  );
}

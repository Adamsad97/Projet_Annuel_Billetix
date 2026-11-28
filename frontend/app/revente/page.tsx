"use client";

// Revente réservée aux acheteurs connectés : annonces chargées avec la session, côté client.

import { useEffect, useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { ResaleCard } from "@/components/resale/resale-card";
import { listResaleListings, type ApiResaleListing } from "@/lib/api/resale";
import { ApiError } from "@/lib/api/http-error";
import { resaleNote } from "@/lib/constants/resale";
import { cardClass } from "@/components/ui/card";
import { t } from "@/lib/i18n/translate";

export default function RevendePage() {
  const [listings, setListings] = useState<ApiResaleListing[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listResaleListings()
      .then((data) => {
        if (!cancelled) setListings(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : t("Impossible de charger les annonces."));
        setListings([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-1 flex-col bg-page">
      <Navbar active="/revente" />

      <main id="contenu" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <div className="mb-2">
          <h1 className="text-2xl font-bold text-ink-1">{t("Revente de billets")}</h1>
          <p className="mt-1 text-sm text-ink-5">
            {t("Achetez des billets revendus par d'autres utilisateurs, au prix d'origine.")}
          </p>
        </div>

        <p className="mb-8 inline-flex items-center gap-2 rounded-full bg-amber-500/10 px-4 py-2 text-xs font-medium text-amber-300 ring-1 ring-inset ring-amber-500/25">
          🛡️ {t(resaleNote)}
        </p>

        {error ? (
          <p className="mb-6 rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger ring-1 ring-inset ring-danger/30">
            {error}
          </p>
        ) : null}

        {listings === null ? (
          <p className={cardClass("px-5 py-10 text-center text-sm text-ink-5")}>{t("Chargement des annonces…")}</p>
        ) : listings.length === 0 ? (
          <p className={cardClass("px-5 py-10 text-center text-sm text-ink-5")}>
            {t("Aucun billet en revente pour le moment.")}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((listing) => (
              <ResaleCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

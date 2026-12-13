"use client";

// Carte du lieu à partir des coordonnées de l'événement.

import dynamic from "next/dynamic";
import { LocationPinIcon } from "@/components/ui/location-pin-icon";
import { t } from "@/lib/i18n/translate";

const EventLocationMapInner = dynamic(() => import("./event-location-map-inner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[280px] items-center justify-center rounded-xl border border-hairline-2 bg-hairline-1 text-sm text-ink-5">
      {t("Chargement de la carte…")}
    </div>
  ),
});

export function EventLocationMap({
  latitude,
  longitude,
  label,
}: {
  latitude: number | null;
  longitude: number | null;
  label: string;
}) {
  if (latitude === null || longitude === null) {
    return (
      <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-hairline-2 bg-hairline-1 py-10 text-center">
        <span className="inline-flex items-center gap-1.5 text-sm text-ink-5">
          <LocationPinIcon />
          {t("Position non renseignée")}
        </span>
        <span className="text-sm text-ink-6">{label}</span>
      </div>
    );
  }

  return <EventLocationMapInner latitude={latitude} longitude={longitude} label={label} />;
}

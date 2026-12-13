"use client";

// Tendance des ventes (GET /admin/sales-trend) : total de la période comparé à la période précédente,
// puis courbe jour par jour, jours sans vente compris.

import { useEffect, useState } from "react";
import { getSalesTrend, type ApiSalesTrendPoint } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/http-error";
import { roundEuros, euros } from "@/lib/format/money";
import { dayMonth, longDate } from "@/lib/format/dates";
import { cardClass } from "@/components/ui/card";
import { TrendChart, type TrendPoint } from "@/components/ui/trend-chart";
import { t, msg } from "@/lib/i18n/translate";

type Metric = "revenue_ttc" | "orders_count" | "tickets_count";

const METRICS: Array<{ id: Metric; label: string; integerOnly: boolean; format: (value: number) => string }> = [
  { id: "revenue_ttc", label: msg("Chiffre d'affaires"), integerOnly: false, format: (value) => euros.format(value) },
  { id: "orders_count", label: msg("Commandes"), integerOnly: true, format: (value) => `${value}` },
  { id: "tickets_count", label: msg("Billets vendus"), integerOnly: true, format: (value) => `${value}` },
];

const PRESETS: Array<{ days: number; label: string }> = [
  { days: 7, label: msg("7 j") },
  { days: 30, label: msg("30 j") },
  { days: 90, label: msg("90 j") },
  { days: 365, label: msg("12 mois") },
];

const DAY_MS = 24 * 60 * 60 * 1000;

function toDayString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function shiftDay(day: string, offsetDays: number): string {
  return toDayString(new Date(new Date(`${day}T00:00:00Z`).getTime() + offsetDays * DAY_MS));
}

function daysBetween(from: string, to: string): number {
  return Math.round((new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / DAY_MS) + 1;
}

/** Une valeur par jour de la période : le serveur ne renvoie que les jours avec au moins une vente. */
function fillDays(points: ApiSalesTrendPoint[], from: string, to: string, metric: Metric): TrendPoint[] {
  const byDay = new Map(points.map((point) => [point.day, Number(point[metric]) || 0]));
  const filled: TrendPoint[] = [];
  for (let day = from; day <= to; day = shiftDay(day, 1)) filled.push({ day, value: byDay.get(day) ?? 0 });
  return filled;
}

function sumOf(points: ApiSalesTrendPoint[], metric: Metric): number {
  return points.reduce((total, point) => total + (Number(point[metric]) || 0), 0);
}

const today = toDayString(new Date());

type LoadTrend = (from: string, to: string) => Promise<ApiSalesTrendPoint[]>;

/** Courbe des ventes ; `loadTrend` choisit la source (toute la plateforme pour l'admin, ses événements pour l'organisateur). */
export function RevenueTrendChart({ loadTrend = getSalesTrend }: { loadTrend?: LoadTrend }) {
  const [metric, setMetric] = useState<Metric>("revenue_ttc");
  const [from, setFrom] = useState(shiftDay(today, -29));
  const [to, setTo] = useState(today);
  const length = daysBetween(from, to);
  const previousFrom = shiftDay(from, -length);
  const previousTo = shiftDay(from, -1);

  // Résultat rattaché à sa période : une réponse arrivée après un changement de dates est ignorée.
  const range = `${from}|${to}`;
  const [result, setResult] = useState<{
    range: string;
    current?: ApiSalesTrendPoint[];
    previous?: ApiSalesTrendPoint[];
    error?: string;
  } | null>(null);
  const loaded = result?.range === range ? result : null;

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadTrend(`${from}T00:00:00.000Z`, `${to}T23:59:59.999Z`),
      // Période précédente de même durée, pour l'évolution ; facultative.
      loadTrend(`${previousFrom}T00:00:00.000Z`, `${previousTo}T23:59:59.999Z`).catch(() => undefined),
    ])
      .then(([current, previous]) => {
        if (!cancelled) setResult({ range: `${from}|${to}`, current, previous });
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({
            range: `${from}|${to}`,
            error: err instanceof ApiError ? err.message : t("Impossible de charger la tendance des ventes."),
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [from, to, previousFrom, previousTo, loadTrend]);

  const activeMetric = METRICS.find((entry) => entry.id === metric)!;
  const total = loaded?.current ? sumOf(loaded.current, metric) : null;
  const previousTotal = loaded?.previous ? sumOf(loaded.previous, metric) : null;
  const evolution =
    total !== null && previousTotal !== null && previousTotal > 0
      ? Math.round(((total - previousTotal) / previousTotal) * 100)
      : null;

  function applyPreset(days: number) {
    setTo(today);
    setFrom(shiftDay(today, -(days - 1)));
  }

  const formatTick = (value: number) =>
    metric === "revenue_ttc"
      ? value >= 10_000
        ? `${Math.round(value / 1000)} k€`
        : roundEuros.format(value)
      : `${value}`;

  return (
    <div className={cardClass("p-5 sm:p-6")}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        {/* Mesure affichée */}
        <div role="tablist" aria-label={t("Mesure")} className="inline-flex rounded-full bg-hairline-1 p-1">
          {METRICS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              role="tab"
              aria-selected={entry.id === metric}
              onClick={() => setMetric(entry.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                entry.id === metric ? "bg-card text-ink-1 shadow-sm" : "text-ink-4 hover:text-ink-1"
              }`}
            >
              {t(entry.label)}
            </button>
          ))}
        </div>

        {/* Période */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full bg-hairline-1 p-1">
            {PRESETS.map((preset) => {
              const active = to === today && length === preset.days;
              return (
                <button
                  key={preset.days}
                  type="button"
                  onClick={() => applyPreset(preset.days)}
                  aria-pressed={active}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active ? "bg-card text-ink-1 shadow-sm" : "text-ink-4 hover:text-ink-1"
                  }`}
                >
                  {t(preset.label)}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-ink-5">
            <input
              type="date"
              aria-label={t("Du")}
              value={from}
              max={to}
              onChange={(event) => event.target.value && setFrom(event.target.value)}
              className="rounded-lg border border-hairline-2 bg-card px-2 py-1.5 text-ink-2 focus:border-brand focus:outline-none"
            />
            <span aria-hidden="true">→</span>
            <input
              type="date"
              aria-label={t("Au")}
              value={to}
              min={from}
              max={today}
              onChange={(event) => event.target.value && setTo(event.target.value)}
              className="rounded-lg border border-hairline-2 bg-card px-2 py-1.5 text-ink-2 focus:border-brand focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Total de la période et évolution */}
      <div className="mb-4 mt-6">
        <p className="text-sm text-ink-5">{t("{metric} sur la période", { metric: t(activeMetric.label) })}</p>
        <div className="mt-1 flex flex-wrap items-baseline gap-3">
          <p className="text-4xl font-extrabold tracking-tight text-ink-1">
            {total === null ? "—" : activeMetric.format(total)}
          </p>
          {evolution !== null ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                evolution > 0
                  ? "bg-emerald-500/15 text-emerald-500"
                  : evolution < 0
                    ? "bg-red-500/15 text-red-500"
                    : "bg-hairline-2 text-ink-4"
              }`}
            >
              <span aria-hidden="true">{evolution > 0 ? "↑" : evolution < 0 ? "↓" : "→"}</span>
              {t("{value} % par rapport aux {days} jours précédents", {
                value: evolution > 0 ? `+${evolution}` : `${evolution}`,
                days: length,
              })}
            </span>
          ) : null}
        </div>
      </div>

      {loaded?.error ? (
        <p className="py-16 text-center text-sm text-red-400">{loaded.error}</p>
      ) : !loaded?.current ? (
        <div className="h-[290px] animate-pulse rounded-xl bg-hairline-1" />
      ) : (
        <TrendChart
          points={fillDays(loaded.current, from, to, metric)}
          label={t(activeMetric.label)}
          integerOnly={activeMetric.integerOnly}
          formatValue={activeMetric.format}
          formatTick={formatTick}
          formatDayShort={(day) => dayMonth.format(day)}
          formatDayLong={(day) => longDate.format(day)}
        />
      )}
    </div>
  );
}

"use client";

// Courbe d'évolution jour par jour (SVG) : axes gradués, aire légère, repère et infobulle au survol,
// navigation au clavier et tableau des valeurs pour les lecteurs d'écran.

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { t } from "@/lib/i18n/translate";

export interface TrendPoint {
  /** Jour au format AAAA-MM-JJ. */
  day: string;
  value: number;
}

const HEIGHT = 290;
// Bande du haut réservée à l'infobulle, pour qu'elle ne masque jamais la courbe.
const MARGIN = { top: 56, right: 16, bottom: 30, left: 56 };
const TARGET_TICK_COUNT = 4;
const TARGET_LABEL_SPACING_PX = 90;

/** Pas « rond » (1, 2, 2,5 ou 5 × 10^n) pour des graduations lisibles. */
function niceStep(rawStep: number): number {
  if (rawStep <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / magnitude;
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  return nice * magnitude;
}

/**
 * Tracé lissé monotone (Fritsch-Carlson) : la courbe passe par chaque point sans dépasser les valeurs
 * réelles (jamais sous zéro, jamais au-dessus d'un pic).
 */
function monotonePath(coordinates: Array<[number, number]>): string {
  const count = coordinates.length;
  if (count === 0) return "";
  if (count < 3) return coordinates.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x},${y}`).join("");
  const slopes: number[] = [];
  for (let index = 0; index < count - 1; index++) {
    const [x0, y0] = coordinates[index];
    const [x1, y1] = coordinates[index + 1];
    slopes.push((y1 - y0) / (x1 - x0 || 1));
  }
  const tangents: number[] = [slopes[0]];
  for (let index = 1; index < count - 1; index++) {
    tangents.push(slopes[index - 1] * slopes[index] <= 0 ? 0 : (slopes[index - 1] + slopes[index]) / 2);
  }
  tangents.push(slopes[count - 2]);
  for (let index = 0; index < count - 1; index++) {
    if (slopes[index] === 0) {
      tangents[index] = 0;
      tangents[index + 1] = 0;
      continue;
    }
    const alpha = tangents[index] / slopes[index];
    const beta = tangents[index + 1] / slopes[index];
    const magnitude = alpha * alpha + beta * beta;
    if (magnitude > 9) {
      const scale = 3 / Math.sqrt(magnitude);
      tangents[index] = scale * alpha * slopes[index];
      tangents[index + 1] = scale * beta * slopes[index];
    }
  }
  let path = `M${coordinates[0][0]},${coordinates[0][1]}`;
  for (let index = 0; index < count - 1; index++) {
    const [x0, y0] = coordinates[index];
    const [x1, y1] = coordinates[index + 1];
    const third = (x1 - x0) / 3;
    path += `C${x0 + third},${y0 + tangents[index] * third} ${x1 - third},${y1 - tangents[index + 1] * third} ${x1},${y1}`;
  }
  return path;
}

function buildTicks(maxValue: number, integerOnly: boolean): number[] {
  let step = niceStep(maxValue / TARGET_TICK_COUNT);
  if (integerOnly) step = Math.max(1, Math.ceil(step));
  const top = Math.max(step, Math.ceil(maxValue / step) * step);
  const ticks: number[] = [];
  for (let value = 0; value <= top + step / 2; value += step) ticks.push(value);
  return ticks;
}

export function TrendChart({
  points,
  label,
  formatValue,
  formatTick,
  formatDayShort,
  formatDayLong,
  integerOnly = false,
}: {
  points: TrendPoint[];
  /** Ce que mesure la courbe (nom accessible du graphique et en-tête du tableau). */
  label: string;
  formatValue: (value: number) => string;
  formatTick: (value: number) => string;
  formatDayShort: (day: Date) => string;
  formatDayLong: (day: Date) => string;
  integerOnly?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const gradientId = useId();

  // Largeur réelle du cadre : le tracé reste net à toutes les tailles d'écran.
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const plotWidth = Math.max(width - MARGIN.left - MARGIN.right, 0);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const maxValue = Math.max(...points.map((point) => point.value), 0);
  const ticks = useMemo(() => buildTicks(maxValue, integerOnly), [maxValue, integerOnly]);
  const top = ticks[ticks.length - 1];

  const xOf = (index: number) =>
    MARGIN.left + (points.length > 1 ? (index / (points.length - 1)) * plotWidth : plotWidth / 2);
  const yOf = (value: number) => MARGIN.top + plotHeight - (value / top) * plotHeight;

  const linePath = monotonePath(points.map((point, index) => [xOf(index), yOf(point.value)]));
  const baselineY = yOf(0);
  const areaPath =
    points.length > 0 ? `${linePath}L${xOf(points.length - 1)},${baselineY}L${xOf(0)},${baselineY}Z` : "";

  // Dates de l'axe horizontal : réparties sans se chevaucher, la dernière toujours visible.
  const labelEvery = Math.max(
    1,
    Math.ceil(points.length / Math.max(1, Math.floor(plotWidth / TARGET_LABEL_SPACING_PX))),
  );
  const dayLabels = points
    .map((point, index) => ({ point, index }))
    .filter(({ index }) => (points.length - 1 - index) % labelEvery === 0);

  function indexFromPointer(event: PointerEvent<SVGRectElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - bounds.left) / Math.max(bounds.width, 1);
    return Math.min(points.length - 1, Math.max(0, Math.round(ratio * (points.length - 1))));
  }

  function handleKeyDown(event: KeyboardEvent<SVGSVGElement>) {
    if (points.length === 0) return;
    const current = hoveredIndex ?? points.length - 1;
    if (event.key === "ArrowLeft") setHoveredIndex(Math.max(0, current - 1));
    else if (event.key === "ArrowRight") setHoveredIndex(Math.min(points.length - 1, current + 1));
    else if (event.key === "Home") setHoveredIndex(0);
    else if (event.key === "End") setHoveredIndex(points.length - 1);
    else if (event.key === "Escape") setHoveredIndex(null);
    else return;
    event.preventDefault();
  }

  const hovered = hoveredIndex !== null ? points[hoveredIndex] : null;
  const lastIndex = points.length - 1;
  const tooltipLeft = hoveredIndex !== null ? Math.min(Math.max(xOf(hoveredIndex), 80), Math.max(width - 80, 80)) : 0;

  return (
    <div>
      <div ref={containerRef} className="relative w-full" style={{ height: HEIGHT }}>
        {width > 0 ? (
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label={label}
            tabIndex={0}
            onKeyDown={handleKeyDown}
            onBlur={() => setHoveredIndex(null)}
            className="overflow-visible rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-brand)" stopOpacity="0.22" />
                <stop offset="100%" stopColor="var(--color-brand)" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Graduations horizontales, discrètes. */}
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={MARGIN.left}
                  x2={MARGIN.left + plotWidth}
                  y1={yOf(tick)}
                  y2={yOf(tick)}
                  stroke="var(--color-hairline-2)"
                  strokeWidth={1}
                />
                <text
                  x={MARGIN.left - 10}
                  y={yOf(tick)}
                  textAnchor="end"
                  dominantBaseline="middle"
                  className="fill-ink-5 text-[11px] tabular-nums"
                >
                  {formatTick(tick)}
                </text>
              </g>
            ))}

            {dayLabels.map(({ point, index }) => (
              <text
                key={point.day}
                x={xOf(index)}
                y={HEIGHT - 8}
                textAnchor={
                  index === 0 && points.length > 1
                    ? "start"
                    : index === lastIndex && points.length > 1
                      ? "end"
                      : "middle"
                }
                className="fill-ink-5 text-[11px]"
              >
                {formatDayShort(new Date(`${point.day}T12:00:00`))}
              </text>
            ))}

            <path d={areaPath} fill={`url(#${gradientId})`} />
            <path
              d={linePath}
              fill="none"
              stroke="var(--color-brand)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {/* Point final : la valeur la plus récente. */}
            {points.length > 0 && hoveredIndex === null ? (
              <circle
                cx={xOf(lastIndex)}
                cy={yOf(points[lastIndex].value)}
                r={4}
                fill="var(--color-brand)"
                stroke="var(--color-card)"
                strokeWidth={2}
              />
            ) : null}

            {hovered && hoveredIndex !== null ? (
              <g pointerEvents="none">
                <line
                  x1={xOf(hoveredIndex)}
                  x2={xOf(hoveredIndex)}
                  y1={MARGIN.top - 6}
                  y2={baselineY}
                  stroke="var(--color-ink-5)"
                  strokeWidth={1}
                />
                <circle
                  cx={xOf(hoveredIndex)}
                  cy={yOf(hovered.value)}
                  r={5}
                  fill="var(--color-brand)"
                  stroke="var(--color-card)"
                  strokeWidth={2}
                />
              </g>
            ) : null}

            {/* Zone de survol plus large que le tracé. */}
            <rect
              x={MARGIN.left}
              y={MARGIN.top}
              width={plotWidth}
              height={plotHeight}
              fill="transparent"
              onPointerMove={(event) => setHoveredIndex(indexFromPointer(event))}
              onPointerDown={(event) => setHoveredIndex(indexFromPointer(event))}
              onPointerLeave={() => setHoveredIndex(null)}
            />
          </svg>
        ) : null}

        {hovered && hoveredIndex !== null ? (
          <div
            role="status"
            className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-xl border border-hairline-3 bg-card px-3 py-2 text-center shadow-xl shadow-black/20"
            style={{ left: tooltipLeft, top: 0 }}
          >
            <p className="whitespace-nowrap text-xs text-ink-5">{formatDayLong(new Date(`${hovered.day}T12:00:00`))}</p>
            <p className="whitespace-nowrap text-sm font-bold text-ink-1">{formatValue(hovered.value)}</p>
          </div>
        ) : null}
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs font-medium text-ink-5 hover:text-ink-2">
          {t("Afficher le tableau des valeurs")}
        </summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-xl border border-hairline-2">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-card text-xs text-ink-5">
              <tr>
                <th className="px-4 py-2 font-medium">{t("Jour")}</th>
                <th className="px-4 py-2 text-right font-medium">{label}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.day} className="border-t border-hairline-2">
                  <td className="px-4 py-1.5 text-ink-3">{formatDayLong(new Date(`${point.day}T12:00:00`))}</td>
                  <td className="px-4 py-1.5 text-right tabular-nums text-ink-1">{formatValue(point.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

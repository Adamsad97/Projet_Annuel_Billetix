"use client";

// Ordinateur portable en 3D (CSS) qui tourne sur lui-même ; immobile, de face, si les animations sont réduites.

import type { CSSProperties } from "react";
import { Logo } from "@/components/layout/logo";
import { t } from "@/lib/i18n/translate";

const LAPTOP_WIDTH = 280;
const LID_HEIGHT = 178;
const LID_THICKNESS = 6;
const LID_TILT_DEGREES = 12;
const BASE_DEPTH = 186;
const BASE_THICKNESS = 9;
const KEYBOARD_ROWS = 5;
const KEYS_PER_ROW = 13;

const PRESERVE_3D: CSSProperties = { transformStyle: "preserve-3d" };
const HIDDEN_BACKFACE: CSSProperties = { backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" };

const ALUMINIUM_EDGE = "#8e8e99";
const ALUMINIUM_SURFACE = "linear-gradient(135deg, #e7e7ea, #c3c3ca 55%, #a3a3ad)";

export function MaintenanceComputer() {
  return (
    <div className="relative flex flex-col items-center" aria-hidden="true">
      <div className="relative" style={{ perspective: "1200px", width: LAPTOP_WIDTH, height: LID_HEIGHT + 70 }}>
        {/* Vue plongeante : le clavier se voit en perspective. */}
        <div className="absolute inset-0" style={{ ...PRESERVE_3D, transform: "rotateX(-16deg)" }}>
          <div
            className="absolute inset-0 motion-safe:animate-[maintenance-computer-spin_14s_linear_infinite]"
            style={PRESERVE_3D}
          >
            {/* Recentré sur l'axe de rotation : le portable tourne sur lui-même, pas autour de sa charnière. */}
            <div
              className="absolute left-0 top-0"
              style={{ ...PRESERVE_3D, width: LAPTOP_WIDTH, transform: `translateZ(${-BASE_DEPTH / 2}px)` }}
            >
              <Lid />
              <Base />
            </div>
          </div>
        </div>
      </div>
      {/* Ombre au sol, fixe. */}
      <div className="-mt-6 h-6 w-72 rounded-[50%] bg-black/30 blur-lg" />
    </div>
  );
}

/** Écran : cadre noir et dalle à l'avant, coque aluminium et logo à l'arrière, incliné vers l'arrière depuis la charnière. */
function Lid() {
  const halfThickness = LID_THICKNESS / 2;
  return (
    <div
      className="absolute left-0 top-0"
      style={{
        ...PRESERVE_3D,
        width: LAPTOP_WIDTH,
        height: LID_HEIGHT,
        transformOrigin: "50% 100%",
        transform: `rotateX(${LID_TILT_DEGREES}deg)`,
      }}
    >
      <div
        className="absolute inset-0 rounded-[2px] bg-[#111016] p-2.5 pb-4"
        style={{ ...HIDDEN_BACKFACE, transform: `translateZ(${halfThickness}px)` }}
      >
        <Screen />
      </div>
      <div
        className="absolute inset-0 flex items-center justify-center rounded-[2px]"
        style={{
          ...HIDDEN_BACKFACE,
          background: ALUMINIUM_SURFACE,
          transform: `rotateY(180deg) translateZ(${halfThickness}px)`,
        }}
      >
        <LidLogo />
      </div>
      <Edges width={LAPTOP_WIDTH} height={LID_HEIGHT} thickness={LID_THICKNESS} centered />
    </div>
  );
}

/** Logo du site sur un autocollant blanc collé au dos de l'écran : coins arrondis, bord fin, reflet et ombre portée. */
function LidLogo() {
  return (
    <span className="relative inline-flex -rotate-6 overflow-hidden rounded-2xl bg-white px-4 pb-2 pt-3 shadow-[0_1px_1px_rgba(0,0,0,0.25),0_2px_6px_rgba(0,0,0,0.18),inset_0_0_0_1px_rgba(0,0,0,0.06)]">
      <Logo wordmarkColorClassName="text-[#12111a]" />
      {/* Reflet du vinyle, discret pour ne pas délaver le logo. */}
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/0 via-white/20 to-white/0" />
    </span>
  );
}

/** Partie clavier : posée à plat, vers l'avant, depuis la charnière. */
function Base() {
  return (
    <div
      className="absolute left-0"
      style={{
        ...PRESERVE_3D,
        top: LID_HEIGHT,
        width: LAPTOP_WIDTH,
        height: BASE_DEPTH,
        transformOrigin: "50% 0",
        transform: "rotateX(90deg)",
      }}
    >
      {/* Dessus : clavier et pavé tactile. */}
      <div
        className="absolute inset-0 flex flex-col items-center gap-3 rounded-[2px] px-5 pt-5"
        style={{ background: ALUMINIUM_SURFACE }}
      >
        <div
          className="grid w-full gap-[3px] rounded-md bg-[#2a2a31]/15 p-1.5"
          style={{ gridTemplateColumns: `repeat(${KEYS_PER_ROW}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: KEYBOARD_ROWS * KEYS_PER_ROW }, (_, keyIndex) => (
            <span key={keyIndex} className="h-[11px] rounded-[2px] bg-[#26252c]" />
          ))}
        </div>
        <div className="h-14 w-24 rounded-md bg-[#b4b4bc] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.12)]" />
      </div>
      {/* Dessous. */}
      <div
        className="absolute inset-0 rounded-[2px] bg-[#6f6f7a]"
        style={{ transform: `translateZ(${-BASE_THICKNESS}px) rotateX(180deg)` }}
      />
      <Edges width={LAPTOP_WIDTH} height={BASE_DEPTH} thickness={BASE_THICKNESS} />
    </div>
  );
}

/**
 * Tranches d'une plaque : centrées sur son plan (écran) ou sous son plan (clavier). Elles ont des angles droits :
 * les faces gardent donc des coins presque vifs, sinon les tranches dépasseraient aux coins.
 * Chaque bande pivote autour du bord qu'elle prolonge.
 */
function Edges({
  width,
  height,
  thickness,
  centered = false,
}: {
  width: number;
  height: number;
  thickness: number;
  centered?: boolean;
}) {
  const offset = centered ? `translateZ(${thickness / 2}px) ` : "";
  const edge: CSSProperties = { position: "absolute", background: ALUMINIUM_EDGE };
  return (
    <>
      <div
        style={{
          ...edge,
          left: 0,
          top: 0,
          width: thickness,
          height,
          transformOrigin: "0 50%",
          transform: `${offset}rotateY(90deg)`,
        }}
      />
      <div
        style={{
          ...edge,
          left: width,
          top: 0,
          width: thickness,
          height,
          transformOrigin: "0 50%",
          transform: `${offset}rotateY(90deg)`,
        }}
      />
      <div
        style={{
          ...edge,
          left: 0,
          top: 0,
          width,
          height: thickness,
          transformOrigin: "50% 0",
          transform: `${offset}rotateX(-90deg)`,
        }}
      />
      <div
        style={{
          ...edge,
          left: 0,
          top: height,
          width,
          height: thickness,
          transformOrigin: "50% 0",
          transform: `${offset}rotateX(-90deg)`,
        }}
      />
    </>
  );
}

function Screen() {
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-[3px] bg-[radial-gradient(ellipse_at_top,#3a1a10,#0d0b12_70%)]">
      <svg viewBox="0 0 24 24" className="h-10 w-10 text-[#f78a6b] motion-safe:animate-[spin_6s_linear_infinite]">
        <path
          fill="currentColor"
          d="M19.14 12.94a7.07 7.07 0 0 0 0-1.88l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.03 7.03 0 0 0-1.63-.94l-.36-2.54a.5.5 0 0 0-.5-.42h-3.84a.5.5 0 0 0-.5.42l-.36 2.54c-.59.24-1.13.56-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.66 8.84a.5.5 0 0 0 .12.64l2.03 1.58a7.07 7.07 0 0 0 0 1.88l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.13.22.39.3.6.22l2.39-.96c.5.38 1.04.7 1.63.94l.36 2.54c.05.24.26.42.5.42h3.84c.24 0 .45-.18.5-.42l.36-2.54c.59-.24 1.13-.56 1.63-.94l2.39.96c.22.08.47 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z"
        />
      </svg>
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/80">{t("Maintenance")}</p>
      <div className="h-1 w-28 overflow-hidden rounded-full bg-white/10">
        <div className="h-full w-1/3 rounded-full bg-[#e8532b] motion-safe:animate-[maintenance-progress_1.8s_ease-in-out_infinite]" />
      </div>
    </div>
  );
}

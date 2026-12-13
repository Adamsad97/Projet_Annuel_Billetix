"use client";

import { useId, type ReactNode } from "react";

/**
 * Action indisponible : bouton grisé, non cliquable, qui explique pourquoi dans une infobulle au survol
 * et au clavier (Tab). aria-disabled plutôt que disabled : un bouton disabled ne reçoit ni le survol
 * dans tous les navigateurs ni le focus, et l'explication resterait invisible.
 */
export function LockedAction({ children, reason }: { children: ReactNode; reason: string }) {
  const tooltipId = useId();
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        aria-disabled="true"
        aria-describedby={tooltipId}
        onClick={(event) => event.preventDefault()}
        className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-full border border-hairline-2 bg-hairline-1 px-4 py-2 text-sm font-medium text-ink-5"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
          <path
            fillRule="evenodd"
            d="M10 2a4 4 0 0 0-4 4v2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1V6a4 4 0 0 0-4-4Zm2 6V6a2 2 0 1 0-4 0v2h4Z"
            clipRule="evenodd"
          />
        </svg>
        {children}
      </button>
      <span
        id={tooltipId}
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-64 -translate-x-1/2 translate-y-1 rounded-xl bg-ink-1 px-3.5 py-2.5 text-center text-xs leading-relaxed font-medium text-card opacity-0 shadow-xl transition duration-150 group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100"
      >
        {reason}
        <span
          aria-hidden="true"
          className="absolute top-full left-1/2 -mt-1 h-2 w-2 -translate-x-1/2 rotate-45 bg-ink-1"
        />
      </span>
    </span>
  );
}

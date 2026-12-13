"use client";

// Mode maintenance : activation avec confirmation, message aux visiteurs, retour prévu et aperçu de la page.

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { listPlatformSettings, updatePlatformSetting } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/http-error";
import { ActionDialog, type ActionDialogState } from "@/components/ui/action-dialog";
import { buttonClass } from "@/components/ui/button";
import { cardClass } from "@/components/ui/card";
import { fieldClass } from "@/components/ui/field";
import { dateTime } from "@/lib/format/dates";
import { t } from "@/lib/i18n/translate";

// Même limite que le serveur (admin-service, MAINTENANCE_MESSAGE_MAX_LENGTH).
const MAINTENANCE_MESSAGE_MAX_LENGTH = 500;

// Raccourcis de saisie du retour prévu, en minutes à partir de maintenant (aide de saisie, pas un réglage métier).
const RETURN_SHORTCUT_MINUTES = [30, 60, 120, 240];

// Durée d'affichage d'un message de confirmation (réglage d'interface).
const FEEDBACK_VISIBLE_MILLISECONDS = 6_000;

interface MaintenanceSettings {
  enabled: boolean;
  message: string;
  /** Valeur du champ datetime-local (heure locale), vide si non communiquée. */
  endAtLocal: string;
}

/** ISO 8601 → « 2026-12-31T18:00 » en heure locale du navigateur. */
function isoToLocalInput(isoDate: string): string {
  const date = new Date(isoDate);
  if (!isoDate || Number.isNaN(date.getTime())) return "";
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

/** Lu au moment de la saisie (gestionnaire d'événement), pas pendant le rendu. */
function isLocalInputInPast(localValue: string): boolean {
  return localValue !== "" && new Date(localValue).getTime() <= Date.now();
}

/** Retour prévu dans un nombre de minutes, au format du champ datetime-local (appelé au clic). */
function localInputFromNow(minutes: number): string {
  return isoToLocalInput(new Date(Date.now() + minutes * 60_000).toISOString());
}

function localInputToIso(localValue: string): string {
  return localValue ? new Date(localValue).toISOString() : "";
}

export function MaintenancePanel() {
  const [saved, setSaved] = useState<MaintenanceSettings | null>(null);
  const [draft, setDraft] = useState<MaintenanceSettings | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState<ActionDialogState | null>(null);
  const [endAtInPast, setEndAtInPast] = useState(false);
  // Replié par défaut, comme les sections de l'accordéon : l'état et l'interrupteur restent visibles.
  const [open, setOpen] = useState(false);

  useEffect(() => {
    listPlatformSettings()
      .then((settings) => {
        const valueOf = (key: string) => settings.find((setting) => setting.key === key)?.value ?? "";
        const loaded = {
          enabled: valueOf("maintenance_mode") === "true",
          message: valueOf("maintenance_message"),
          endAtLocal: isoToLocalInput(valueOf("maintenance_end_at")),
        };
        setSaved(loaded);
        setDraft(loaded);
        setEndAtInPast(isLocalInputInPast(loaded.endAtLocal));
      })
      .catch((error) =>
        setLoadError(error instanceof ApiError ? error.message : t("Impossible de charger le mode maintenance.")),
      );
  }, []);

  // Une confirmation s'efface d'elle-même ; une erreur reste affichée.
  useEffect(() => {
    if (feedback?.kind !== "success") return;
    const timer = window.setTimeout(() => setFeedback(null), FEEDBACK_VISIBLE_MILLISECONDS);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  if (!saved || !draft) {
    return <p className={cardClass("mb-6 px-5 py-6 text-sm text-ink-5")}>{loadError ?? t("Chargement…")}</p>;
  }

  const detailsChanged = draft.message !== saved.message || draft.endAtLocal !== saved.endAtLocal;

  function updateEndAt(localValue: string) {
    if (!draft) return;
    setDraft({ ...draft, endAtLocal: localValue });
    setEndAtInPast(isLocalInputInPast(localValue));
  }

  function setEndAtFromNow(minutes: number) {
    updateEndAt(localInputFromNow(minutes));
  }

  /** Enregistre les champs modifiés, puis l'état demandé ; renvoie faux en cas d'échec. */
  async function persist(nextEnabled: boolean): Promise<boolean> {
    if (!saved || !draft) return false;
    setSaving(true);
    setFeedback(null);
    try {
      if (draft.message.trim() !== saved.message) {
        await updatePlatformSetting("maintenance_message", draft.message.trim());
      }
      if (draft.endAtLocal !== saved.endAtLocal) {
        await updatePlatformSetting("maintenance_end_at", localInputToIso(draft.endAtLocal));
      }
      if (nextEnabled !== saved.enabled) {
        await updatePlatformSetting("maintenance_mode", String(nextEnabled));
      }
      const next = { ...draft, message: draft.message.trim(), enabled: nextEnabled };
      setSaved(next);
      setDraft(next);
      setFeedback({
        kind: "success",
        text:
          nextEnabled !== saved.enabled
            ? nextEnabled
              ? t("Maintenance activée : les visiteurs voient désormais la page de maintenance.")
              : t("Maintenance terminée : le site est de nouveau ouvert à tous.")
            : t("Informations de maintenance enregistrées."),
      });
      return true;
    } catch (error) {
      setFeedback({
        kind: "error",
        text: error instanceof ApiError ? error.message : t("L'enregistrement a échoué."),
      });
      return false;
    } finally {
      setSaving(false);
    }
  }

  function askToggle() {
    if (!saved) return;
    setDialog(
      saved.enabled
        ? {
            title: t("Terminer la maintenance ?"),
            message: t("Le site redevient accessible à tous les visiteurs dans les secondes qui suivent."),
            confirmLabel: t("Rouvrir le site"),
            onConfirm: () => void persist(false),
          }
        : {
            title: t("Activer le mode maintenance ?"),
            message: t(
              "Les visiteurs, acheteurs et organisateurs verront la page de maintenance et ne pourront plus rien faire sur le site. Seuls les administrateurs gardent l'accès.",
            ),
            confirmLabel: t("Activer la maintenance"),
            danger: true,
            onConfirm: () => void persist(true),
          },
    );
  }

  return (
    <section
      className={cardClass(
        `mb-3 overflow-hidden transition-shadow ${saved.enabled ? "border-warning/40 shadow-xl shadow-warning/10" : ""}`,
      )}
      aria-labelledby="maintenance-title"
    >
      {/* En-tête : état du site et interrupteur. */}
      <header className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-hairline-1">
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          aria-controls="maintenance-details"
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span
            aria-hidden="true"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ring-1 transition-colors ${
              saved.enabled ? "bg-warning/15 text-warning ring-warning/30" : "bg-hairline-1 text-ink-3 ring-hairline-2"
            }`}
          >
            <WrenchIcon />
          </span>
          <span className="min-w-0">
            <span id="maintenance-title" className="block text-sm font-semibold text-ink-1">
              {t("Mode maintenance")}
            </span>
            <span className="mt-0.5 block text-xs text-ink-5">
              {t(
                "Ferme le site au public pendant une intervention : seuls la connexion et l'espace administrateur restent accessibles.",
              )}
            </span>
          </span>
        </button>

        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
              saved.enabled
                ? "bg-warning/10 text-warning ring-warning/30"
                : "bg-success/10 text-success ring-success/25"
            }`}
          >
            <span className="relative flex h-2 w-2" aria-hidden="true">
              {saved.enabled ? (
                <span className="absolute inline-flex h-full w-full rounded-full bg-warning opacity-60 motion-safe:animate-ping" />
              ) : null}
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${saved.enabled ? "bg-warning" : "bg-success"}`}
              />
            </span>
            {saved.enabled ? t("Site fermé au public") : t("Site en ligne")}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={saved.enabled}
            aria-label={t("Mode maintenance")}
            onClick={askToggle}
            disabled={saving}
            className={`relative inline-flex h-7 w-[52px] shrink-0 items-center rounded-full ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50 ${
              saved.enabled ? "bg-warning ring-warning" : "bg-hairline-3 ring-hairline-3"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-white shadow-md transition-transform ${
                saved.enabled ? "translate-x-[27px]" : "translate-x-1"
              }`}
            />
          </button>
          <button
            type="button"
            onClick={() => setOpen((current) => !current)}
            aria-expanded={open}
            aria-controls="maintenance-details"
            aria-label={open ? t("Masquer les réglages de maintenance") : t("Afficher les réglages de maintenance")}
            className="flex h-8 w-8 items-center justify-center rounded-full text-base text-ink-5 transition-colors hover:bg-hairline-2 hover:text-ink-1"
          >
            <span aria-hidden="true" className={`flex transition-transform ${open ? "rotate-180" : ""}`}>
              <SvgIcon>
                <path d="m6 9 6 6 6-6" />
              </SvgIcon>
            </span>
          </button>
        </div>
      </header>

      {saved.enabled ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-warning/25 bg-warning/10 px-6 py-3 text-sm">
          <p className="flex items-center gap-2 text-ink-2">
            <AlertIcon />
            {t("Les visiteurs voient actuellement la page de maintenance.")}
          </p>
          <button
            type="button"
            onClick={askToggle}
            disabled={saving}
            className="font-semibold text-warning underline-offset-4 hover:underline disabled:opacity-50"
          >
            {t("Rouvrir le site")}
          </button>
        </div>
      ) : null}

      {open ? (
        <div id="maintenance-details">
          <div className="grid grid-cols-1 border-t border-hairline-2 lg:grid-cols-[minmax(0,1fr)_340px]">
            {/* Informations affichées aux visiteurs. */}
            <div className="flex flex-col gap-7 px-6 py-6">
              <div>
                <FieldLabel htmlFor="maintenance-message" title={t("Message aux visiteurs")} />
                <div className="relative mt-2">
                  <textarea
                    id="maintenance-message"
                    rows={4}
                    maxLength={MAINTENANCE_MESSAGE_MAX_LENGTH}
                    value={draft.message}
                    onChange={(event) => setDraft({ ...draft, message: event.target.value })}
                    placeholder={t("Ex. : mise à jour du système de paiement. Merci de votre patience.")}
                    className={fieldClass("w-full resize-none px-4 pb-8 pt-3 text-sm leading-relaxed")}
                  />
                  <span className="pointer-events-none absolute bottom-2.5 right-3.5 text-[11px] tabular-nums text-ink-6">
                    {draft.message.length} / {MAINTENANCE_MESSAGE_MAX_LENGTH}
                  </span>
                </div>
                <p className="mt-2 text-xs text-ink-5">{t("Affiché sous le titre de la page de maintenance.")}</p>
              </div>

              <div>
                <FieldLabel htmlFor="maintenance-end-at" title={t("Retour prévu")} />
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <input
                      id="maintenance-end-at"
                      type="datetime-local"
                      value={draft.endAtLocal}
                      onChange={(event) => updateEndAt(event.target.value)}
                      className={fieldClass("w-60 px-3.5 py-2.5 text-sm")}
                    />
                  </div>
                  {draft.endAtLocal ? (
                    <button
                      type="button"
                      onClick={() => updateEndAt("")}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-ink-4 transition-colors hover:bg-hairline-1 hover:text-ink-1"
                    >
                      <CloseIcon />
                      {t("Retirer")}
                    </button>
                  ) : null}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-ink-5">{t("Dans")}</span>
                  {RETURN_SHORTCUT_MINUTES.map((minutes) => (
                    <button
                      key={minutes}
                      type="button"
                      onClick={() => setEndAtFromNow(minutes)}
                      className="rounded-full border border-hairline-3 px-3 py-1 text-xs font-medium text-ink-3 transition-colors hover:border-brand/50 hover:bg-brand/10 hover:text-ink-1"
                    >
                      {minutes < 60 ? t("{minutes} min", { minutes }) : t("{hours} h", { hours: minutes / 60 })}
                    </button>
                  ))}
                </div>
                <p className={`mt-2 text-xs ${endAtInPast ? "text-warning" : "text-ink-5"}`}>
                  {endAtInPast
                    ? t("Cette heure est déjà passée : la page indiquera que la réouverture est imminente.")
                    : t("Affiché avec le temps restant. Sans date, rien n'est indiqué.")}
                </p>
              </div>
            </div>

            {/* Aperçu de ce que voient les visiteurs. */}
            <aside className="flex flex-col gap-3 border-t border-hairline-2 bg-hairline-1 px-6 py-6 lg:border-l lg:border-t-0">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-5">{t("Aperçu visiteur")}</p>
                <Link
                  href="/maintenance"
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-link hover:text-link-hover"
                >
                  {t("Page complète")}
                  <ExternalIcon />
                </Link>
              </div>
              <div className="overflow-hidden rounded-xl border border-hairline-2 bg-page shadow-sm">
                <div className="flex items-center gap-1.5 border-b border-hairline-2 px-3 py-2" aria-hidden="true">
                  <span className="h-2 w-2 rounded-full bg-hairline-4" />
                  <span className="h-2 w-2 rounded-full bg-hairline-4" />
                  <span className="h-2 w-2 rounded-full bg-hairline-4" />
                </div>
                <div className="flex flex-col items-center px-5 py-6 text-center">
                  <span
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-accent"
                    aria-hidden="true"
                  >
                    <GearIcon />
                  </span>
                  <p className="mt-3 text-sm font-bold text-ink-1">{t("Maintenance en cours")}</p>
                  <p className="mt-1 text-xs text-ink-4">{t("Merci de revenir ultérieurement.")}</p>
                  {draft.message.trim() ? (
                    <p className="mt-3 line-clamp-4 whitespace-pre-line text-xs leading-relaxed text-ink-4">
                      {draft.message.trim()}
                    </p>
                  ) : null}
                  {draft.endAtLocal ? (
                    <p className="mt-3 rounded-lg border border-hairline-2 bg-card px-3 py-1.5 text-[11px] text-ink-3">
                      {t("Retour prévu :")}{" "}
                      <span className="font-medium text-ink-1">{dateTime.format(new Date(draft.endAtLocal))}</span>
                    </p>
                  ) : null}
                </div>
              </div>
            </aside>
          </div>

          {/* Pied : état de l'enregistrement et actions. */}
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline-2 px-6 py-4">
            <div className="min-h-5 text-sm" role="status">
              {feedback ? (
                <span
                  className={`inline-flex items-center gap-2 ${feedback.kind === "error" ? "text-danger" : "text-success"}`}
                >
                  {feedback.kind === "error" ? <AlertIcon /> : <CheckIcon />}
                  {feedback.text}
                </span>
              ) : detailsChanged ? (
                <span className="inline-flex items-center gap-2 text-ink-4">
                  <span className="h-1.5 w-1.5 rounded-full bg-warning" aria-hidden="true" />
                  {t("Modifications non enregistrées")}
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              {detailsChanged ? (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(saved);
                    setEndAtInPast(isLocalInputInPast(saved.endAtLocal));
                  }}
                  disabled={saving}
                  className="rounded-full px-4 py-2 text-sm font-medium text-ink-4 transition-colors hover:bg-hairline-1 hover:text-ink-1"
                >
                  {t("Annuler")}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void persist(saved.enabled)}
                disabled={saving || !detailsChanged}
                className={
                  detailsChanged
                    ? buttonClass("primary", "rounded-full px-5 py-2 text-sm")
                    : "cursor-not-allowed rounded-full bg-hairline-2 px-5 py-2 text-sm font-semibold text-ink-6"
                }
              >
                {saving ? t("Enregistrement…") : t("Enregistrer")}
              </button>
            </div>
          </footer>
        </div>
      ) : null}

      <ActionDialog state={dialog} onClose={() => setDialog(null)} />
    </section>
  );
}

function FieldLabel({ htmlFor, title }: { htmlFor: string; title: string }) {
  return (
    <div className="flex items-center justify-between">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-ink-1">
        {title}
      </label>
      <span className="text-xs text-ink-6">{t("Facultatif")}</span>
    </div>
  );
}

function SvgIcon({ size = 16, children }: { size?: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function WrenchIcon() {
  return (
    <SvgIcon size={22}>
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    </SvgIcon>
  );
}

function GearIcon() {
  return (
    <SvgIcon size={20}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </SvgIcon>
  );
}

function AlertIcon() {
  return (
    <SvgIcon>
      <path d="m10.29 3.86-8.18 14.14A2 2 0 0 0 3.84 21h16.32a2 2 0 0 0 1.73-3l-8.18-14.14a2 2 0 0 0-3.42 0Z" />
      <path d="M12 9v4M12 17h.01" />
    </SvgIcon>
  );
}

function CheckIcon() {
  return (
    <SvgIcon>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 3 3 5-6" />
    </SvgIcon>
  );
}

function CloseIcon() {
  return (
    <SvgIcon size={14}>
      <path d="M18 6 6 18M6 6l12 12" />
    </SvgIcon>
  );
}

function ExternalIcon() {
  return (
    <SvgIcon size={12}>
      <path d="M15 3h6v6M10 14 21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5" />
    </SvgIcon>
  );
}

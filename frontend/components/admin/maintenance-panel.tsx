"use client";

// Mode maintenance : activation avec confirmation, message aux visiteurs, retour prévu et aperçu de la page.

import Link from "next/link";
import { useEffect, useState } from "react";
import { listPlatformSettings, updatePlatformSetting } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/http-error";
import { ActionDialog, type ActionDialogState } from "@/components/ui/action-dialog";
import { buttonClass } from "@/components/ui/button";
import { cardClass } from "@/components/ui/card";
import { fieldClass } from "@/components/ui/field";
import { t } from "@/lib/i18n/translate";

// Même limite que le serveur (admin-service, MAINTENANCE_MESSAGE_MAX_LENGTH).
const MAINTENANCE_MESSAGE_MAX_LENGTH = 500;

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

  if (!saved || !draft) {
    return <p className={cardClass("mb-6 px-5 py-6 text-sm text-ink-5")}>{loadError ?? t("Chargement…")}</p>;
  }

  const detailsChanged = draft.message !== saved.message || draft.endAtLocal !== saved.endAtLocal;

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
        `mb-6 overflow-hidden ${saved.enabled ? "border-warning/50 shadow-lg shadow-warning/10" : ""}`,
      )}
      aria-labelledby="maintenance-title"
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-4 px-5 py-4 ${saved.enabled ? "bg-warning/10" : ""}`}
      >
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg ${saved.enabled ? "bg-warning/20" : "bg-hairline-2"}`}
            aria-hidden="true"
          >
            🛠
          </span>
          <div className="min-w-0">
            <h2 id="maintenance-title" className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink-1">
              {t("Mode maintenance")}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  saved.enabled ? "bg-warning/20 text-warning" : "bg-success/15 text-success"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${saved.enabled ? "bg-warning motion-safe:animate-pulse" : "bg-success"}`}
                />
                {saved.enabled ? t("Actif — site fermé au public") : t("Inactif — site ouvert")}
              </span>
            </h2>
            <p className="mt-0.5 text-xs text-ink-5">
              {t(
                "Ferme le site au public pendant une intervention : seuls la connexion et l'espace administrateur restent accessibles.",
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={saved.enabled}
          aria-label={t("Mode maintenance")}
          onClick={askToggle}
          disabled={saving}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
            saved.enabled ? "bg-warning" : "bg-hairline-4"
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
              saved.enabled ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 border-t border-hairline-1 px-5 py-5 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="text-sm font-medium text-ink-2">{t("Message aux visiteurs")}</span>
          <textarea
            rows={3}
            maxLength={MAINTENANCE_MESSAGE_MAX_LENGTH}
            value={draft.message}
            onChange={(event) => setDraft({ ...draft, message: event.target.value })}
            placeholder={t("Facultatif : affiché sous le titre de la page de maintenance.")}
            className={fieldClass("w-full resize-y px-3.5 py-2.5")}
          />
          <span className="text-right text-xs text-ink-5">
            {draft.message.length} / {MAINTENANCE_MESSAGE_MAX_LENGTH}
          </span>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink-2">{t("Retour prévu")}</span>
          <input
            type="datetime-local"
            value={draft.endAtLocal}
            onChange={(event) => {
              setDraft({ ...draft, endAtLocal: event.target.value });
              setEndAtInPast(isLocalInputInPast(event.target.value));
            }}
            className={fieldClass("w-full px-3.5 py-2.5")}
          />
          <span className={`text-xs ${endAtInPast ? "text-warning" : "text-ink-5"}`}>
            {endAtInPast
              ? t("Cette heure est déjà passée : la page indiquera que la réouverture est imminente.")
              : t("Facultatif : affiché avec un compte à rebours. Videz le champ pour ne pas l'afficher.")}
          </span>
          {draft.endAtLocal ? (
            <button
              type="button"
              onClick={() => {
                setDraft({ ...draft, endAtLocal: "" });
                setEndAtInPast(false);
              }}
              className="self-start text-xs font-medium text-link hover:text-link-hover"
            >
              {t("Retirer la date")}
            </button>
          ) : null}
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline-1 px-5 py-4">
        <p className={`text-sm ${feedback?.kind === "error" ? "text-danger" : "text-success"}`} role="status">
          {feedback?.text ?? ""}
        </p>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/maintenance"
            target="_blank"
            rel="noopener"
            className={buttonClass("secondary", "rounded-full px-4 py-2 text-sm")}
          >
            {t("Aperçu de la page")}
          </Link>
          <button
            type="button"
            onClick={() => void persist(saved.enabled)}
            disabled={saving || !detailsChanged}
            className={buttonClass("primary", "rounded-full px-4 py-2 text-sm")}
          >
            {saving ? t("Enregistrement…") : t("Enregistrer")}
          </button>
        </div>
      </div>

      <ActionDialog state={dialog} onClose={() => setDialog(null)} />
    </section>
  );
}

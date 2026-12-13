"use client";

// Paramètres en accordéon, une section à la fois, sections sensibles réservées au super admin ; seuls les champs modifiés sont enregistrés.

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { listPlatformSettings, updatePlatformSetting, type ApiPlatformSetting } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/http-error";
import { FIELDS, fromInput, SECTION_ORDER, SECTIONS, settingLabel, toInput } from "@/lib/admin/settings-catalog";
import { cardClass } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { t } from "@/lib/i18n/translate";

const MAINTENANCE_SECTION_ID = "maintenance";

// Durée d'affichage d'un message de confirmation (réglage d'interface).
const FEEDBACK_VISIBLE_MILLISECONDS = 6_000;

interface SectionGroup {
  id: string;
  superAdminOnly: boolean;
  settings: ApiPlatformSetting[];
}

export function SettingsAccordion() {
  const [settings, setSettings] = useState<ApiPlatformSetting[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    listPlatformSettings()
      .then(setSettings)
      .catch((err) => setError(err instanceof ApiError ? err.message : t("Impossible de charger les paramètres.")));
  }, []);

  const groups = useMemo<SectionGroup[]>(() => {
    if (!settings) return [];
    const byId = new Map<string, SectionGroup>();
    for (const setting of settings) {
      // Réglée dans son propre panneau (MaintenancePanel), au-dessus de l'accordéon.
      if (setting.section === MAINTENANCE_SECTION_ID) continue;
      const group = byId.get(setting.section) ?? {
        id: setting.section,
        superAdminOnly: setting.super_admin_only,
        settings: [],
      };
      group.settings.push(setting);
      byId.set(setting.section, group);
    }
    const rank = (id: string) => (SECTION_ORDER.indexOf(id) === -1 ? SECTION_ORDER.length : SECTION_ORDER.indexOf(id));
    // Dans une section : ordre logique du catalogue, pas l'ordre alphabétique des clés.
    const fieldOrder = Object.keys(FIELDS);
    const fieldRank = (key: string) => (fieldOrder.indexOf(key) === -1 ? fieldOrder.length : fieldOrder.indexOf(key));
    for (const group of byId.values()) group.settings.sort((a, b) => fieldRank(a.key) - fieldRank(b.key));
    return [...byId.values()].sort((a, b) => rank(a.id) - rank(b.id));
  }, [settings]);

  function applySaved(saved: ApiPlatformSetting[]) {
    setSettings((current) =>
      current ? current.map((setting) => saved.find((item) => item.key === setting.key) ?? setting) : current,
    );
  }

  if (settings === null) {
    return <p className={cardClass("px-5 py-6 text-sm text-ink-5")}>{error ?? t("Chargement…")}</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {groups.map((group) => (
        <SectionPanel
          key={group.id}
          group={group}
          open={openId === group.id}
          onToggle={() => setOpenId((current) => (current === group.id ? null : group.id))}
          onSaved={applySaved}
        />
      ))}
    </div>
  );
}

function SectionPanel({
  group,
  open,
  onToggle,
  onSaved,
}: {
  group: SectionGroup;
  open: boolean;
  onToggle: () => void;
  onSaved: (saved: ApiPlatformSetting[]) => void;
}) {
  const meta = SECTIONS[group.id] ?? SECTIONS.other;
  const initial = useMemo(
    () => Object.fromEntries(group.settings.map((setting) => [setting.key, toInput(setting.key, setting.value)])),
    [group.settings],
  );
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  // Nouvelles valeurs du serveur (après enregistrement) : on repart d'elles.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- resynchronise le formulaire sur les valeurs enregistrées
    setValues(initial);
  }, [initial]);

  // Une confirmation s'efface d'elle-même ; une erreur reste affichée.
  useEffect(() => {
    if (message?.kind !== "success") return;
    const timer = window.setTimeout(() => setMessage(null), FEEDBACK_VISIBLE_MILLISECONDS);
    return () => window.clearTimeout(timer);
  }, [message]);

  const changedKeys = group.settings.map((setting) => setting.key).filter((key) => values[key] !== initial[key]);
  const panelId = `settings-${group.id}`;

  async function save() {
    setMessage(null);
    const invalid = changedKeys.find((key) => fromInput(key, values[key]) === null);
    if (invalid) {
      setMessage({ kind: "error", text: t("Valeur invalide : {label}.", { label: settingLabel(invalid) }) });
      return;
    }
    setSaving(true);
    const saved: ApiPlatformSetting[] = [];
    try {
      for (const key of changedKeys) {
        const result = await updatePlatformSetting(key, fromInput(key, values[key]) as string);
        const original = group.settings.find((setting) => setting.key === key)!;
        saved.push({ ...original, value: result.value });
      }
      setMessage({
        kind: "success",
        text:
          saved.length > 1
            ? t("{length} paramètres enregistrés.", { length: saved.length })
            : t("{length} paramètre enregistré.", { length: saved.length }),
      });
    } catch (err) {
      setMessage({
        kind: "error",
        text: `${saved.length ? t("{length} enregistré(s), puis erreur : ", { length: saved.length }) : ""}${err instanceof ApiError ? err.message : t("L'enregistrement a échoué.")}`,
      });
    } finally {
      if (saved.length) onSaved(saved);
      setSaving(false);
    }
  }

  return (
    <section
      className={cardClass(
        `overflow-hidden transition-[border-color,box-shadow] ${open ? "border-hairline-3 shadow-xl shadow-black/10" : "hover:border-hairline-2"}`,
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-hairline-1"
      >
        <span
          aria-hidden="true"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 transition-colors ${
            open ? "bg-brand/10 text-accent ring-brand/25" : "bg-hairline-1 text-ink-3 ring-hairline-2"
          }`}
        >
          <SectionIcon sectionId={group.id} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink-1">{t(meta.title)}</span>
          <span className="mt-0.5 block text-xs text-ink-5">{t(meta.description)}</span>
        </span>
        <span className="hidden shrink-0 items-center gap-2 sm:flex">
          {group.superAdminOnly ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-hairline-1 px-2.5 py-1 text-[11px] font-semibold text-ink-4 ring-1 ring-hairline-2">
              <Icon size={12}>
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </Icon>
              {t("Super admin")}
            </span>
          ) : null}
          {changedKeys.length ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/10 px-2.5 py-1 text-[11px] font-semibold text-warning ring-1 ring-warning/25">
              {changedKeys.length > 1 ? t("{count} modifications", { count: changedKeys.length }) : t("1 modification")}
            </span>
          ) : (
            <span className="rounded-full bg-hairline-1 px-2.5 py-1 text-[11px] font-medium tabular-nums text-ink-5 ring-1 ring-hairline-2">
              {group.settings.length > 1 ? t("{count} réglages", { count: group.settings.length }) : t("1 réglage")}
            </span>
          )}
        </span>
        <span
          aria-hidden="true"
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-5 transition-transform ${open ? "rotate-180" : ""}`}
        >
          <Icon size={16}>
            <path d="m6 9 6 6 6-6" />
          </Icon>
        </span>
      </button>

      {open ? (
        <div id={panelId} className="border-t border-hairline-2">
          <ul className="divide-y divide-hairline-2">
            {group.settings.map((setting) => {
              const field = FIELDS[setting.key];
              const isText = field?.format === "text" || setting.type === "string";
              const changed = values[setting.key] !== initial[setting.key];
              const inputId = `setting-${setting.key}`;
              return (
                <li
                  key={setting.key}
                  className={`relative grid grid-cols-1 items-center gap-3 px-5 py-4 transition-colors sm:grid-cols-[minmax(0,1fr)_minmax(0,360px)] sm:gap-8 ${
                    changed ? "bg-brand/5" : ""
                  }`}
                >
                  {changed ? <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-brand" /> : null}
                  <div className="min-w-0">
                    <label htmlFor={inputId} className="text-sm font-medium text-ink-1">
                      {settingLabel(setting.key, setting.description)}
                    </label>
                    {field?.help ? <p className="mt-1 text-xs leading-relaxed text-ink-5">{t(field.help)}</p> : null}
                  </div>
                  <div className="flex items-stretch overflow-hidden rounded-xl border border-hairline-2 bg-hairline-1 transition-[border-color,box-shadow] focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15">
                    <input
                      id={inputId}
                      type="text"
                      inputMode={isText ? undefined : "decimal"}
                      value={values[setting.key] ?? ""}
                      onChange={(event) => setValues((current) => ({ ...current, [setting.key]: event.target.value }))}
                      className={`min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-6 focus:outline-none ${
                        isText ? "" : "text-right font-medium tabular-nums"
                      }`}
                    />
                    {field?.unit ? (
                      <span className="flex max-w-[60%] items-center border-l border-hairline-2 bg-hairline-1 px-3 text-xs leading-tight text-ink-5">
                        {t(field.unit)}
                      </span>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline-2 bg-hairline-1 px-5 py-3.5">
            <div className="min-h-5 text-sm" role="status">
              {message ? (
                <span
                  className={`inline-flex items-center gap-2 ${message.kind === "error" ? "text-danger" : "text-success"}`}
                >
                  {message.kind === "error" ? (
                    <Icon size={16}>
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 8v4M12 16h.01" />
                    </Icon>
                  ) : (
                    <Icon size={16}>
                      <circle cx="12" cy="12" r="9" />
                      <path d="m8 12 3 3 5-6" />
                    </Icon>
                  )}
                  {message.text}
                </span>
              ) : (
                <span className="text-xs text-ink-5">
                  {t("Chaque modification est enregistrée dans le journal d'audit.")}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {changedKeys.length ? (
                <button
                  type="button"
                  onClick={() => {
                    setValues(initial);
                    setMessage(null);
                  }}
                  disabled={saving}
                  className="rounded-full px-4 py-2 text-sm font-medium text-ink-4 transition-colors hover:bg-hairline-2 hover:text-ink-1"
                >
                  {t("Annuler")}
                </button>
              ) : null}
              <button
                type="button"
                onClick={save}
                disabled={saving || changedKeys.length === 0}
                className={
                  changedKeys.length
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
    </section>
  );
}

function Icon({ size, children }: { size: number; children: ReactNode }) {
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

/** Icône de chaque section (repli : engrenage). */
function SectionIcon({ sectionId }: { sectionId: string }) {
  switch (sectionId) {
    case "security":
      return (
        <Icon size={18}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
          <rect x="9" y="10" width="6" height="5" rx="1" />
          <path d="M10 10V8.5a2 2 0 0 1 4 0V10" />
        </Icon>
      );
    case "tickets":
      return (
        <Icon size={18}>
          <path d="M3 9a3 3 0 0 0 0 6v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3a3 3 0 0 0 0-6V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2Z" />
          <path d="M13 5v2M13 11v2M13 17v2" />
        </Icon>
      );
    case "events":
      return (
        <Icon size={18}>
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </Icon>
      );
    case "orders":
      return (
        <Icon size={18}>
          <circle cx="9" cy="21" r="1" />
          <circle cx="20" cy="21" r="1" />
          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
        </Icon>
      );
    case "fees":
      return (
        <Icon size={18}>
          <path d="M19 5 5 19" />
          <circle cx="6.5" cy="6.5" r="2.5" />
          <circle cx="17.5" cy="17.5" r="2.5" />
        </Icon>
      );
    case "payment_fees":
      return (
        <Icon size={18}>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M2 10h20M6 15h4" />
        </Icon>
      );
    case "payouts":
      return (
        <Icon size={18}>
          <path d="M3 21h18M3 10h18M5 6l7-3 7 3M6 10v11M10 10v11M14 10v11M18 10v11" />
        </Icon>
      );
    case "notifications":
      return (
        <Icon size={18}>
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="m22 7-10 6L2 7" />
        </Icon>
      );
    case "legal":
      return (
        <Icon size={18}>
          <path d="M12 3v18M5 21h14M3 7h18M6 7l-3 7a3 3 0 0 0 6 0L6 7ZM18 7l-3 7a3 3 0 0 0 6 0l-3-7Z" />
        </Icon>
      );
    case "display":
      return (
        <Icon size={18}>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </Icon>
      );
    default:
      return (
        <Icon size={18}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 1v4M12 19v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M1 12h4M19 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83" />
        </Icon>
      );
  }
}

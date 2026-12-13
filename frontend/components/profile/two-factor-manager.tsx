"use client";

// Gestion réelle de la 2FA via le backend.

import { useEffect, useState, type FormEvent } from "react";
import { confirm2fa, disable2fa, get2faStatus, setup2fa, type TwoFactorSetup } from "@/lib/api/two-factor";
import { ApiError } from "@/lib/api/http-error";
import { Alert } from "@/components/ui/alert";
import { MutedMessage } from "@/components/ui/muted-message";
import { buttonClass } from "@/components/ui/button";
import { cardClass } from "@/components/ui/card";
import { t } from "@/lib/i18n/translate";

type Step = "loading" | "off" | "setup" | "backup-codes" | "on" | "disabling" | "load-error";

export function TwoFactorManager() {
  const [step, setStep] = useState<Step>("loading");
  const [setupData, setSetupData] = useState<TwoFactorSetup | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    get2faStatus()
      .then((enabled) => {
        if (!cancelled) setStep(enabled ? "on" : "off");
      })
      .catch(() => {
        if (!cancelled) setStep("load-error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleStartSetup() {
    setError(null);
    setSubmitting(true);
    try {
      const data = await setup2fa();
      setSetupData(data);
      setStep("setup");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("Impossible d'initialiser la 2FA."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmSetup(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await confirm2fa(code);
      setBackupCodes(result.backup_codes);
      setCode("");
      setStep("backup-codes");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("Code invalide, veuillez réessayer."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDisable(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await disable2fa(code);
      setCode("");
      setStep("off");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("Impossible de désactiver la 2FA."));
    } finally {
      setSubmitting(false);
    }
  }

  if (step === "loading") {
    return <MutedMessage />;
  }

  if (step === "load-error") {
    return <Alert>{t("Impossible de charger l'état de la 2FA.")}</Alert>;
  }

  if (step === "on") {
    return (
      <div className={cardClass("p-6")}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-ink-1">{t("Authentification 2FA")}</h2>
            <p className="mt-1 text-sm text-ink-5">{t("Via application TOTP (Google Authenticator)")}</p>
          </div>
          <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300 ring-1 ring-inset ring-emerald-500/30">
            {t("Activé")}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setStep("disabling");
          }}
          className="mt-6 w-full rounded-full bg-red-500/15 py-3 text-sm font-medium text-red-300 ring-1 ring-inset ring-red-500/30 transition-colors hover:bg-red-500/25"
        >
          {t("Désactiver la 2FA")}
        </button>
      </div>
    );
  }

  if (step === "disabling") {
    return (
      <div className={cardClass("p-6")}>
        <h2 className="text-lg font-bold text-ink-1">{t("Désactiver la 2FA")}</h2>
        <p className="mt-1 text-sm text-ink-5">
          {t("Saisissez un code de votre application TOTP (ou un code de secours) pour confirmer.")}
        </p>

        <form onSubmit={handleDisable} className="mt-4 flex flex-col gap-3">
          <input
            type="text"
            required
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder={t("Code à 6 chiffres ou code de secours")}
            className="rounded-xl border border-hairline-2 bg-hairline-1 px-4 py-3 text-center text-lg tracking-[0.2em] text-ink-1 placeholder:text-sm placeholder:tracking-normal placeholder:text-ink-6 focus:border-blue-500 focus:outline-none"
          />
          {error ? <p className="text-center text-xs text-red-300">{error}</p> : null}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                setCode("");
                setError(null);
                setStep("on");
              }}
              className="flex-1 rounded-full bg-hairline-1 py-3 text-sm font-medium text-ink-2 ring-1 ring-inset ring-hairline-2 transition-colors hover:bg-hairline-2"
            >
              {t("Annuler")}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-full bg-red-500/15 py-3 text-sm font-semibold text-red-300 ring-1 ring-inset ring-red-500/30 transition-colors hover:bg-red-500/25 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? t("Désactivation…") : t("Confirmer")}
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (step === "backup-codes") {
    return (
      <div className={cardClass("p-6")}>
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/15 text-2xl">
          ✓
        </div>
        <h2 className="text-center text-lg font-bold text-ink-1">{t("2FA activée")}</h2>
        <p className="mt-1 text-center text-sm text-amber-300">
          {t("⚠️ Notez ces codes de secours maintenant — ils ne seront plus jamais réaffichés.")}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-hairline-2 bg-hairline-1 p-4 font-mono text-sm text-ink-1">
          {backupCodes.map((backupCode) => (
            <span key={backupCode}>{backupCode}</span>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setStep("on")}
          className={buttonClass("primary", "mt-5 w-full rounded-full py-3 text-sm")}
        >
          {t("J'ai noté mes codes")}
        </button>
      </div>
    );
  }

  if (step === "setup" && setupData) {
    return (
      <div className={cardClass("p-6")}>
        <h2 className="text-lg font-bold text-ink-1">{t("Activer la 2FA")}</h2>
        <p className="mt-1 text-sm text-ink-5">
          {t("Scannez ce code avec Google Authenticator ou une app TOTP équivalente.")}
        </p>

        <div className="mx-auto my-5 w-36">
          {/* eslint-disable-next-line @next/next/no-img-element -- data URI généré côté serveur */}
          <img src={setupData.qrCodeDataUrl} alt={t("QR code 2FA")} className="w-full rounded-lg" />
        </div>

        <p className="mb-4 text-center font-mono text-xs text-ink-5">
          {t("Clé manuelle : {secret}", { secret: setupData.secret })}
        </p>

        <form onSubmit={handleConfirmSetup} className="flex flex-col gap-3">
          <input
            type="text"
            inputMode="numeric"
            required
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder={t("Code à 6 chiffres")}
            className="rounded-xl border border-hairline-2 bg-hairline-1 px-4 py-3 text-center text-lg tracking-[0.3em] text-ink-1 placeholder:tracking-normal placeholder:text-ink-6 focus:border-blue-500 focus:outline-none"
          />
          {error ? <p className="text-center text-xs text-red-300">{error}</p> : null}
          <button
            type="submit"
            disabled={submitting}
            className={buttonClass(
              "primary",
              "w-full rounded-full py-3 text-sm disabled:cursor-not-allowed disabled:opacity-60",
            )}
          >
            {submitting ? t("Vérification…") : t("Confirmer et activer")}
          </button>
        </form>
      </div>
    );
  }

  // step === "off"
  return (
    <div className={cardClass("relative overflow-hidden p-7 text-center")}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-brand/20 blur-3xl"
      />
      <div className="relative mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-amber-500 text-3xl shadow-lg shadow-brand/30">
        🛡️
      </div>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-400 ring-1 ring-inset ring-amber-500/30">
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        {t("Désactivée")}
      </span>
      <h2 className="mt-3 text-xl font-bold text-ink-1">{t("Protégez votre compte en 1 minute")}</h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-ink-5">
        {t("Votre compte est moins protégé sans authentification à deux facteurs.")}
      </p>
      <ul className="mx-auto mt-5 flex max-w-sm flex-col gap-2.5 text-left text-sm text-ink-3">
        {[
          t("Un code de votre application d'authentification à chaque connexion"),
          t("Vos billets restent inaccessibles même si votre mot de passe fuite"),
          t("Désactivable à tout moment depuis cette page"),
        ].map((benefit) => (
          <li key={benefit} className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs text-emerald-400"
            >
              ✓
            </span>
            {benefit}
          </li>
        ))}
      </ul>
      {error ? <p className="mt-3 text-xs text-red-300">{error}</p> : null}
      <button
        type="button"
        onClick={handleStartSetup}
        disabled={submitting}
        className={buttonClass(
          "primary",
          "mt-6 w-full rounded-full py-3 text-sm disabled:cursor-not-allowed disabled:opacity-60",
        )}
      >
        {submitting ? t("Chargement…") : t("Activer la 2FA")}
      </button>
    </div>
  );
}

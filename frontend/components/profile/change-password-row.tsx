"use client";

import { useEffect, useState, type FormEvent } from "react";
import { PasswordRequirements } from "@/components/auth/password-requirements";
import { PasswordInput } from "@/components/ui/password-input";
import { changePassword } from "@/lib/api/password";
import { ApiError } from "@/lib/api/http-error";
import {
  containsPersonalInfo,
  evaluatePassword,
  PERSONAL_INFO_ERROR,
  type PasswordPersonalInfo,
} from "@/lib/auth/password-policy";
import { getStoredUser } from "@/lib/auth/session";
import { useRegistrationPolicy } from "@/lib/auth/use-registration-policy";
import { buttonClass } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/field";
import { t } from "@/lib/i18n/translate";

export function ChangePasswordRow() {
  const [open, setOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [personalInfo, setPersonalInfo] = useState<PasswordPersonalInfo>({});
  const { passwordMinLength: minLength } = useRegistrationPolicy();
  const passwordRules = evaluatePassword(newPassword, minLength);
  const passwordValid = passwordRules.every((rule) => rule.ok);

  // Lu après montage : la session n'existe que côté navigateur.
  useEffect(() => {
    const user = getStoredUser();
    if (user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPersonalInfo({
        firstName: user.first_name,
        lastName: user.last_name,
        birthDate: user.birth_date,
      });
    }
  }, []);

  function reset() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!passwordValid) {
      setError(t("Le nouveau mot de passe ne respecte pas toutes les règles indiquées."));
      return;
    }
    if (containsPersonalInfo(newPassword, personalInfo)) {
      setError(t(PERSONAL_INFO_ERROR));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t("Les deux mots de passe ne correspondent pas."));
      return;
    }

    setSubmitting(true);
    try {
      await changePassword(currentPassword, newPassword);
      setSuccess(true);
      reset();
      setOpen(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("Impossible de modifier le mot de passe."));
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <div className="flex items-center justify-between gap-4 px-5 py-4">
        <div>
          <p className="text-sm font-bold text-ink-1">{t("Mot de passe")}</p>
          {success ? <p className="text-xs text-emerald-400">{t("✓ Modifié avec succès")}</p> : null}
        </div>
        <button
          type="button"
          onClick={() => {
            setSuccess(false);
            setOpen(true);
          }}
          className={buttonClass("secondary", "shrink-0 rounded-full px-3.5 py-1.5 text-xs")}
        >
          {t("Modifier")}
        </button>
      </div>
    );
  }

  return (
    <div className="px-5 py-4">
      <p className="mb-3 text-sm font-bold text-ink-1">{t("Modifier le mot de passe")}</p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
        <PasswordInput
          required
          autoComplete="current-password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          placeholder={t("Mot de passe actuel")}
          className={fieldClass("px-4 py-2.5")}
        />
        <PasswordInput
          required
          autoComplete="new-password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          placeholder={t("Nouveau mot de passe ({minLength} caractères min.)", { minLength })}
          className={fieldClass("px-4 py-2.5")}
        />
        <PasswordInput
          required
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          placeholder={t("Confirmer le nouveau mot de passe")}
          className={fieldClass("px-4 py-2.5")}
        />
        <PasswordRequirements rules={passwordRules} password={newPassword} confirmPassword={confirmPassword} />
        {error ? <p className="text-xs text-red-300">{error}</p> : null}
        <div className="mt-1 flex gap-2.5">
          <button
            type="button"
            onClick={() => {
              reset();
              setOpen(false);
            }}
            className="flex-1 rounded-full bg-hairline-1 py-2.5 text-xs font-medium text-ink-2 ring-1 ring-inset ring-hairline-2 transition-colors hover:bg-hairline-2"
          >
            {t("Annuler")}
          </button>
          <button
            type="submit"
            disabled={submitting || !passwordValid || newPassword !== confirmPassword}
            className={buttonClass(
              "primary",
              "flex-1 rounded-full py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-60",
            )}
          >
            {submitting ? t("Modification…") : t("Confirmer")}
          </button>
        </div>
      </form>
    </div>
  );
}

"use client";

// Accueil physique : l'admin crée l'événement d'un organisateur, en créant ou promouvant son compte au besoin.

import { useEffect, useState, type FormEvent } from "react";
import { AdminShell } from "@/components/layout/admin-shell";
import { CreateEventForm } from "@/components/create-event/create-event-form";
import { listCategories, type ApiCategory } from "@/lib/api/categories";
import { listTicketTierTypes, type ApiTicketTierType } from "@/lib/api/ticket-tier-types";
import { changeUserRole, searchUsers, type ApiAdminUser } from "@/lib/api/admin";
import { registerUser, requestPasswordReset } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/http-error";
import { ageInYears, underageMessage } from "@/lib/auth/age";
import { useRegistrationPolicy } from "@/lib/auth/use-registration-policy";
import { BackLink } from "@/components/ui/back-link";
import { MutedMessage } from "@/components/ui/muted-message";
import { buttonClass } from "@/components/ui/button";
import { cardClass } from "@/components/ui/card";
import { fieldClass } from "@/components/ui/field";
import { t, msg } from "@/lib/i18n/translate";

const roleLabel: Record<ApiAdminUser["role"], string> = {
  BUYER: msg("Acheteur"),
  ORGANIZER: msg("Organisateur"),
  ADMIN: msg("Admin"),
  AGENT: msg("Agent"),
  SUPER_ADMIN: msg("Super-admin"),
};

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

// Jamais transmis ni affiché — le compte est créé puis un email de
// définition de mot de passe est immédiatement envoyé (cf. handleCreateAccount).
function randomPassword(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  // Suffixe fixe pour satisfaire la politique de mot de passe ; l'aléa reste dans les 32 premiers caractères.
  return `${btoa(String.fromCharCode(...bytes))}Aa1!`;
}

export default function AdminCreateEventForOrganizerPage() {
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [tierTypes, setTierTypes] = useState<ApiTicketTierType[]>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ApiAdminUser[] | undefined>(undefined);
  const [selected, setSelected] = useState<ApiAdminUser | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [showCreateAccount, setShowCreateAccount] = useState(false);
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [newBirthDate, setNewBirthDate] = useState("");
  const { minimumAge } = useRegistrationPolicy();
  const newAccountUnderage = newBirthDate !== "" && ageInYears(newBirthDate) < minimumAge;
  const [newPhone, setNewPhone] = useState("");
  const [creatingAccount, setCreatingAccount] = useState(false);

  useEffect(() => {
    listCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
    listTicketTierTypes()
      .then(setTierTypes)
      .catch(() => setTierTypes([]));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShowCreateAccount(false);
    if (!query.trim()) {
      setResults(undefined);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timeout = setTimeout(() => {
      // Pas de filtre par rôle : un acheteur doit aussi remonter pour pouvoir être promu organisateur.
      searchUsers({ q: query.trim(), limit: 10 })
        .then((result) => {
          if (!cancelled) setResults(result.data);
        })
        .catch((err) => {
          if (!cancelled) setError(err instanceof ApiError ? err.message : "Recherche impossible.");
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [query]);

  async function handlePromoteAndSelect(candidate: ApiAdminUser) {
    setBusyId(candidate.id);
    setError(null);
    try {
      const updated = await changeUserRole(candidate.id, "ORGANIZER");
      setSelected(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("Impossible de passer ce compte organisateur."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setCreatingAccount(true);
    try {
      const session = await registerUser({
        email: query.trim(),
        password: randomPassword(),
        first_name: newFirstName.trim(),
        last_name: newLastName.trim(),
        birth_date: newBirthDate,
        role: "ORGANIZER",
      });
      // Mot de passe généré inconnu de tous : l'organisateur reçoit un lien pour définir le sien.
      await requestPasswordReset(session.user.email).catch(() => undefined);
      setSelected({
        id: session.user.id,
        email: session.user.email,
        first_name: session.user.first_name,
        last_name: session.user.last_name,
        phone: session.user.phone,
        role: "ORGANIZER",
        is_email_verified: session.user.is_email_verified,
        two_factor_enabled: session.user.two_factor_enabled,
        // Compte tout juste créé : valeurs neutres pour les champs non typés par AuthUser.
        failed_login_attempts: 0,
        locked_until: null,
        is_active: true,
        is_suspended: false,
        suspension_reason: null,
        suspended_at: null,
        created_at: new Date().toISOString(),
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("Impossible de créer ce compte."));
    } finally {
      setCreatingAccount(false);
    }
  }

  return (
    <AdminShell active="/admin/evenements">
      <BackLink href="/admin/evenements">{t("Événements")}</BackLink>

      <div className="mb-8">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink-1">
          {t("Créer un événement pour un organisateur")}
        </h1>
        <p className="mt-1 text-sm text-ink-5">
          {t("Pour un organisateur venu directement au bureau — l'événement sera créé sous son compte.")}
        </p>
      </div>

      {!selected ? (
        <div className="flex max-w-xl flex-col gap-3 rounded-2xl border border-hairline-2 bg-card p-5 sm:p-6">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink-3">{t("Organisateur (nom ou email) *")}</span>
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("ex: marie.kone@email.com")}
              autoFocus
              className={fieldClass("px-4 py-3")}
            />
          </label>

          {error ? <p className="text-sm text-red-300">{error}</p> : null}

          {searching ? (
            <MutedMessage>{t("Recherche…")}</MutedMessage>
          ) : results !== undefined ? (
            <>
              {results.length > 0 ? (
                <div className={cardClass("overflow-hidden")}>
                  {results.map((account) => {
                    const selectable =
                      !account.is_suspended &&
                      account.role !== "ADMIN" &&
                      account.role !== "AGENT" &&
                      account.role !== "SUPER_ADMIN";
                    const needsPromotion = account.role === "BUYER";
                    return (
                      <button
                        key={account.id}
                        type="button"
                        onClick={() =>
                          selectable
                            ? needsPromotion
                              ? handlePromoteAndSelect(account)
                              : setSelected(account)
                            : undefined
                        }
                        disabled={!selectable || busyId === account.id}
                        className="flex w-full items-center justify-between gap-3 border-b border-hairline-1 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-hairline-1 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <span>
                          <span className="block text-sm font-medium text-ink-1">
                            {account.first_name} {account.last_name}
                          </span>
                          <span className="block text-xs text-ink-5">
                            {account.email} · {t(roleLabel[account.role])}
                          </span>
                        </span>
                        {account.is_suspended ? (
                          <span className="shrink-0 rounded-full bg-red-500/15 px-2 py-0.5 text-xs font-medium text-red-300">
                            {t("Suspendu")}
                          </span>
                        ) : busyId === account.id ? (
                          <span className="shrink-0 text-xs text-ink-5">…</span>
                        ) : needsPromotion ? (
                          <span className="shrink-0 text-xs font-medium text-link">{t("Passer organisateur →")}</span>
                        ) : selectable ? (
                          <span className="shrink-0 text-sm text-link">{t("Choisir →")}</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <MutedMessage>{t("Aucun compte trouvé pour cette recherche.")}</MutedMessage>
              )}

              {isValidEmail(query.trim()) ? (
                showCreateAccount ? (
                  <form onSubmit={handleCreateAccount} className={cardClass("flex flex-col gap-3 p-4")}>
                    <p className="text-sm font-medium text-ink-1">
                      {t("Nouveau compte organisateur — {value}", { value: query.trim() })}
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        required
                        value={newFirstName}
                        onChange={(event) => setNewFirstName(event.target.value)}
                        placeholder={t("Prénom")}
                        className={fieldClass("px-3 py-2")}
                      />
                      <input
                        required
                        value={newLastName}
                        onChange={(event) => setNewLastName(event.target.value)}
                        placeholder={t("Nom")}
                        className={fieldClass("px-3 py-2")}
                      />
                    </div>
                    <label className="flex flex-col gap-1 text-xs text-ink-4">
                      {t("Date de naissance")}
                      <input
                        type="date"
                        required
                        max={new Date().toISOString().slice(0, 10)}
                        value={newBirthDate}
                        onChange={(event) => setNewBirthDate(event.target.value)}
                        aria-invalid={newAccountUnderage}
                        className={fieldClass(`px-3 py-2 ${newAccountUnderage ? "border-danger" : ""}`)}
                      />
                    </label>
                    {newAccountUnderage ? (
                      <p
                        role="alert"
                        className="rounded-xl bg-danger/10 px-3 py-2 text-xs font-medium text-danger ring-1 ring-inset ring-danger/30"
                      >
                        {underageMessage(minimumAge)}
                      </p>
                    ) : null}
                    <input
                      value={newPhone}
                      onChange={(event) => setNewPhone(event.target.value)}
                      placeholder={t("Téléphone (optionnel)")}
                      className={fieldClass("px-3 py-2")}
                    />
                    <p className="text-xs text-ink-5">
                      {t("Un email lui sera envoyé pour qu'il définisse son mot de passe.")}
                    </p>
                    <button
                      type="submit"
                      disabled={creatingAccount || newAccountUnderage}
                      className={buttonClass("primary", "rounded-full px-4 py-2.5 text-sm disabled:opacity-50")}
                    >
                      {creatingAccount ? t("Création…") : t("Créer le compte et continuer →")}
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowCreateAccount(true)}
                    className="rounded-xl border border-dashed border-hairline-2 py-2.5 text-sm font-medium text-link transition-colors hover:border-hairline-4 hover:text-link-hover"
                  >
                    {t("+ Nouveau compte organisateur pour « {value} »", { value: query.trim() })}
                  </button>
                )
              ) : null}
            </>
          ) : null}
        </div>
      ) : (
        <>
          <div className="mx-auto mb-6 flex max-w-2xl items-center justify-between rounded-2xl border border-brand/25 bg-brand/5 px-5 py-3">
            <p className="text-sm text-ink-2">
              {t("Pour")}{" "}
              <span className="font-semibold">
                {selected.first_name} {selected.last_name}
              </span>{" "}
              ({selected.email})
            </p>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="text-sm font-medium text-ink-4 hover:text-ink-1"
            >
              {t("Changer")}
            </button>
          </div>

          <CreateEventForm categories={categories} tierTypes={tierTypes} adminOrganizerId={selected.id} />
        </>
      )}
    </AdminShell>
  );
}

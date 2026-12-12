"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AdminShell } from "@/components/layout/admin-shell";
import { CategoryRow } from "@/components/admin/category-row";
import { TicketTierTypeRow } from "@/components/admin/ticket-tier-type-row";
import { VatRatesSection } from "@/components/admin/vat-rates-section";
import { ActionDialog, type ActionDialogState } from "@/components/ui/action-dialog";
import {
  createCategory,
  deleteCategory,
  listAllCategories,
  updateCategory,
  type ApiCategory,
} from "@/lib/api/categories";
import {
  createTicketTierType,
  deleteTicketTierType,
  listAllTicketTierTypes,
  updateTicketTierType,
  type ApiTicketTierType,
} from "@/lib/api/ticket-tier-types";
import { ApiError } from "@/lib/api/http-error";
import { MutedMessage } from "@/components/ui/muted-message";
import { buttonClass } from "@/components/ui/button";
import { cardClass } from "@/components/ui/card";
import { fieldClass } from "@/components/ui/field";
import { t } from "@/lib/i18n/translate";
import { Pagination } from "@/components/ui/pagination";
import { useClientPagination } from "@/lib/pagination/use-pagination";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<ApiCategory[] | undefined>(undefined);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [newCode, setNewCode] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newEmoji, setNewEmoji] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);

  const [tierTypes, setTierTypes] = useState<ApiTicketTierType[] | undefined>(undefined);
  const [tierTypesError, setTierTypesError] = useState<string | null>(null);
  // Pages de la taille réglée par l'admin (list_page_size), une par liste.
  const categoryPages = useClientPagination(categories ?? []);
  const tierTypePages = useClientPagination(tierTypes ?? []);
  const [newTierLabel, setNewTierLabel] = useState("");
  const [newTierEmoji, setNewTierEmoji] = useState("");
  const [creatingTierType, setCreatingTierType] = useState(false);

  const [dialog, setDialog] = useState<ActionDialogState | null>(null);

  useEffect(() => {
    listAllCategories()
      .then(setCategories)
      .catch((err) =>
        setCategoriesError(err instanceof ApiError ? err.message : t("Impossible de charger les catégories.")),
      );
    listAllTicketTierTypes()
      .then(setTierTypes)
      .catch((err) =>
        setTierTypesError(
          err instanceof ApiError ? err.message : t("Impossible de charger les noms de catégorie de billet."),
        ),
      );
  }, []);

  async function handleCreateCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCategoriesError(null);
    setCreatingCategory(true);
    try {
      const created = await createCategory({
        code: newCode.trim().toUpperCase(),
        label: newLabel.trim(),
        emoji: newEmoji.trim() || undefined,
        display_order: (categories?.length ?? 0) + 1,
      });
      setCategories((prev) => [...(prev ?? []), created]);
      setNewCode("");
      setNewLabel("");
      setNewEmoji("");
    } catch (err) {
      setCategoriesError(err instanceof ApiError ? err.message : t("Impossible de créer la catégorie."));
    } finally {
      setCreatingCategory(false);
    }
  }

  async function handleSaveCategory(
    id: string,
    dto: { code: string; label: string; emoji: string; display_order: number },
  ) {
    setCategoriesError(null);
    try {
      const updated = await updateCategory(id, {
        code: dto.code,
        label: dto.label,
        emoji: dto.emoji || undefined,
        display_order: dto.display_order,
      });
      setCategories((prev) => prev?.map((category) => (category.id === id ? updated : category)));
    } catch (err) {
      setCategoriesError(err instanceof ApiError ? err.message : t("Impossible de modifier la catégorie."));
      throw err;
    }
  }

  async function handleToggleCategoryActive(id: string, isActive: boolean) {
    setCategoriesError(null);
    try {
      const updated = await updateCategory(id, { is_active: isActive });
      setCategories((prev) => prev?.map((category) => (category.id === id ? updated : category)));
    } catch (err) {
      setCategoriesError(err instanceof ApiError ? err.message : t("Impossible de modifier la catégorie."));
    }
  }

  function handleDeleteCategory(id: string) {
    setDialog({
      title: t("Supprimer cette catégorie ?"),
      message: t(
        "Définitif — impossible si elle est déjà utilisée par un événement (désactivez-la plutôt dans ce cas).",
      ),
      confirmLabel: t("Supprimer"),
      danger: true,
      onConfirm: async () => {
        setCategoriesError(null);
        try {
          await deleteCategory(id);
          setCategories((prev) => prev?.filter((category) => category.id !== id));
        } catch (err) {
          setCategoriesError(err instanceof ApiError ? err.message : t("Impossible de supprimer la catégorie."));
        }
      },
    });
  }

  async function handleCreateTierType(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTierTypesError(null);
    setCreatingTierType(true);
    try {
      const created = await createTicketTierType({
        label: newTierLabel.trim(),
        emoji: newTierEmoji.trim() || undefined,
        display_order: (tierTypes?.length ?? 0) + 1,
      });
      setTierTypes((prev) => [...(prev ?? []), created]);
      setNewTierLabel("");
      setNewTierEmoji("");
    } catch (err) {
      setTierTypesError(
        err instanceof ApiError ? err.message : t("Impossible de créer ce nom de catégorie de billet."),
      );
    } finally {
      setCreatingTierType(false);
    }
  }

  async function handleSaveTierType(id: string, dto: { label: string; emoji: string; display_order: number }) {
    setTierTypesError(null);
    try {
      const updated = await updateTicketTierType(id, {
        label: dto.label,
        emoji: dto.emoji || undefined,
        display_order: dto.display_order,
      });
      setTierTypes((prev) => prev?.map((type) => (type.id === id ? updated : type)));
    } catch (err) {
      setTierTypesError(
        err instanceof ApiError ? err.message : t("Impossible de modifier ce nom de catégorie de billet."),
      );
    }
  }

  async function handleToggleTierTypeActive(id: string, isActive: boolean) {
    setTierTypesError(null);
    try {
      const updated = await updateTicketTierType(id, { is_active: isActive });
      setTierTypes((prev) => prev?.map((type) => (type.id === id ? updated : type)));
    } catch (err) {
      setTierTypesError(
        err instanceof ApiError ? err.message : t("Impossible de modifier ce nom de catégorie de billet."),
      );
    }
  }

  function handleDeleteTierType(id: string) {
    setDialog({
      title: t("Supprimer ce nom de catégorie de billet ?"),
      message: t(
        "Définitif — impossible s'il est déjà utilisé par une catégorie de billet (désactivez-le plutôt dans ce cas).",
      ),
      confirmLabel: t("Supprimer"),
      danger: true,
      onConfirm: async () => {
        setTierTypesError(null);
        try {
          await deleteTicketTierType(id);
          setTierTypes((prev) => prev?.filter((type) => type.id !== id));
        } catch (err) {
          setTierTypesError(
            err instanceof ApiError ? err.message : t("Impossible de supprimer ce nom de catégorie de billet."),
          );
        }
      },
    });
  }

  return (
    <AdminShell active="/admin/categories">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink-1">{t("Catégories")}</h1>
        <p className="mt-1 text-sm text-ink-5">
          {t(
            "Ces listes alimentent les listes déroulantes du formulaire de création d'événement côté organisateur : catégories, noms de billets et taux de TVA. Désactivez une entrée plutôt que de la supprimer si elle est déjà utilisée.",
          )}
        </p>
      </div>

      <section className="mb-10">
        <h2 className="mb-3 text-lg font-semibold text-ink-1">{t("Catégories d'événement")}</h2>

        <form onSubmit={handleCreateCategory} className={cardClass("mb-4 flex flex-wrap items-end gap-3 p-4")}>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-accent/80">{t("Emoji")}</span>
            <input
              value={newEmoji}
              onChange={(event) => setNewEmoji(event.target.value)}
              maxLength={8}
              placeholder="🎨"
              className={fieldClass("w-16 px-3 py-2 text-center")}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-accent/80">{t("Code *")}</span>
            <input
              required
              value={newCode}
              onChange={(event) => setNewCode(event.target.value.toUpperCase())}
              placeholder="EXPOSITION"
              pattern="[A-Z][A-Z0-9_]*"
              title={t("Majuscules, chiffres et underscore uniquement")}
              className={fieldClass("w-40 px-3 py-2")}
            />
          </label>
          <label className="flex flex-1 flex-col gap-1.5">
            <span className="text-xs font-medium text-accent/80">{t("Libellé *")}</span>
            <input
              required
              value={newLabel}
              onChange={(event) => setNewLabel(event.target.value)}
              placeholder={t("Exposition")}
              className={fieldClass("w-full px-3 py-2")}
            />
          </label>
          <button
            type="submit"
            disabled={creatingCategory}
            className={buttonClass("primary", "rounded-full px-5 py-2.5 text-sm disabled:opacity-50")}
          >
            {creatingCategory ? t("Ajout…") : "+ Ajouter"}
          </button>
        </form>

        {categoriesError ? (
          <p className="mb-4 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-300">
            {categoriesError}
          </p>
        ) : null}

        {categories === undefined ? (
          <MutedMessage />
        ) : categories.length === 0 ? (
          <div className={cardClass("px-5 py-10 text-center text-sm text-ink-5")}>
            {t("Aucune catégorie — ajoutez la première ci-dessus.")}
          </div>
        ) : (
          <div className={cardClass("overflow-hidden")}>
            <div className="grid grid-cols-[60px_1fr_90px_auto] gap-3 border-b border-hairline-1 px-4 py-2 text-xs font-medium uppercase tracking-wide text-ink-5">
              <span />
              <span>{t("Catégorie")}</span>
              <span className="text-center">{t("Ordre")}</span>
              <span />
            </div>
            {categoryPages.pageItems.map((category) => (
              <CategoryRow
                key={category.id}
                category={category}
                onSave={handleSaveCategory}
                onToggleActive={handleToggleCategoryActive}
                onDelete={handleDeleteCategory}
              />
            ))}
          </div>
        )}
        <div className="mt-3">
          <Pagination page={categoryPages.page} pageCount={categoryPages.pageCount} onChange={categoryPages.setPage} />
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-ink-1">{t("Catégories de billets")}</h2>
        <p className="mb-3 text-sm text-ink-5">
          {t(
            "Noms disponibles quand un organisateur ajoute une catégorie de billet à son événement (ex: Standard, VIP) — plus de saisie libre.",
          )}
        </p>

        <form onSubmit={handleCreateTierType} className={cardClass("mb-4 flex flex-wrap items-end gap-3 p-4")}>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-accent/80">{t("Emoji")}</span>
            <input
              value={newTierEmoji}
              onChange={(event) => setNewTierEmoji(event.target.value)}
              maxLength={8}
              placeholder="🎟️"
              className={fieldClass("w-16 px-3 py-2 text-center")}
            />
          </label>
          <label className="flex flex-1 flex-col gap-1.5">
            <span className="text-xs font-medium text-accent/80">{t("Nom *")}</span>
            <input
              required
              value={newTierLabel}
              onChange={(event) => setNewTierLabel(event.target.value)}
              placeholder={t("Early Bird")}
              className={fieldClass("w-full px-3 py-2")}
            />
          </label>
          <button
            type="submit"
            disabled={creatingTierType}
            className={buttonClass("primary", "rounded-full px-5 py-2.5 text-sm disabled:opacity-50")}
          >
            {creatingTierType ? t("Ajout…") : "+ Ajouter"}
          </button>
        </form>

        {tierTypesError ? (
          <p className="mb-4 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-300">
            {tierTypesError}
          </p>
        ) : null}

        {tierTypes === undefined ? (
          <MutedMessage />
        ) : tierTypes.length === 0 ? (
          <div className={cardClass("px-5 py-10 text-center text-sm text-ink-5")}>
            {t("Aucun nom — ajoutez le premier ci-dessus.")}
          </div>
        ) : (
          <div className={cardClass("overflow-hidden")}>
            <div className="grid grid-cols-[60px_1fr_90px_auto] gap-3 border-b border-hairline-1 px-4 py-2 text-xs font-medium uppercase tracking-wide text-ink-5">
              <span />
              <span>{t("Nom")}</span>
              <span className="text-center">{t("Ordre")}</span>
              <span />
            </div>
            {tierTypePages.pageItems.map((type) => (
              <TicketTierTypeRow
                key={type.id}
                type={type}
                onSave={handleSaveTierType}
                onToggleActive={handleToggleTierTypeActive}
                onDelete={handleDeleteTierType}
              />
            ))}
          </div>
        )}
        <div className="mt-3">
          <Pagination page={tierTypePages.page} pageCount={tierTypePages.pageCount} onChange={tierTypePages.setPage} />
        </div>
      </section>

      <VatRatesSection />

      <ActionDialog state={dialog} onClose={() => setDialog(null)} />
    </AdminShell>
  );
}

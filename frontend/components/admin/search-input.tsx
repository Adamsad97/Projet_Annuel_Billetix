"use client";

import { SearchField } from "@/components/ui/search-field";

/** Recherche des listes admin : même champ que le reste du site (icône, bouton d'effacement). */
export function SearchInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return <SearchField value={value} onChange={onChange} placeholder={placeholder} className="w-full sm:max-w-sm" />;
}

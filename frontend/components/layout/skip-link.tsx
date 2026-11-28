// Premier élément focusable : envoie le clavier au contenu, par-dessus l'en-tête.

export function SkipLink({ label }: { label: string }) {
  return (
    <a href="#contenu" className="skip-link">
      {label}
    </a>
  );
}

import { AuthHeader } from "@/components/layout/auth-header";

// Gabarit des pages d'authentification (connexion, inscription, mot de passe,
// vérification d'email) : en-tête, puis formulaire centré dans l'écran.

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col bg-page">
      <AuthHeader />
      <main
        id="contenu"
        tabIndex={-1}
        className="relative isolate flex flex-1 items-center justify-center overflow-hidden px-6 py-16"
      >
        {/* Halos de marque derrière le formulaire. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute left-1/2 top-0 h-80 w-[40rem] -translate-x-1/2 rounded-full bg-brand/15 blur-[120px]" />
          <div className="absolute bottom-0 right-[10%] h-64 w-64 rounded-full bg-blue-500/10 blur-[100px]" />
        </div>
        {/* Pleine largeur : chaque carte garde la largeur maximale qui lui est propre. */}
        <div className="flex w-full flex-col items-center">{children}</div>
      </main>
    </div>
  );
}

import type { Metadata } from "next";
import { SHARED_OPEN_GRAPH, SITE_URL } from "@/lib/site-url";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import { SessionManager } from "@/components/auth/session-manager";
import { AgentSpaceGuard } from "@/components/auth/agent-space-guard";
import { PreviewBanner } from "@/components/admin/preview-banner";
import { I18nProvider } from "@/lib/i18n/provider";
import { getLocale, getT } from "@/lib/i18n/server";
import { RealtimeNotifier } from "@/components/realtime/realtime-notifier";
import { SkipLink } from "@/components/layout/skip-link";
import { MaintenanceGate } from "@/components/maintenance/maintenance-gate";
import { fetchPublicSettings } from "@/lib/api/platform-settings";
import { readMaintenanceState } from "@/lib/maintenance/maintenance";

// Attente maximale de l'état de maintenance au rendu serveur : au-delà, la page s'affiche normalement.
const MAINTENANCE_STATE_TIMEOUT_MILLISECONDS = 1500;

// Script synchrone avant le premier rendu pour éviter un flash sombre en mode clair.
const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("billetix-theme");if(t==="light"||(!t&&window.matchMedia("(prefers-color-scheme: light)").matches)){document.documentElement.setAttribute("data-theme","light");}}catch(e){}})();`;

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    // Base des URL absolues (aperçus de partage, adresses canoniques).
    metadataBase: SITE_URL,
    // Nom de la marque : identique dans toutes les langues.
    title: "BilleTix",
    description: t("Concerts, festivals, spectacles près de chez vous. Paiement sécurisé."),
    openGraph: { ...SHARED_OPEN_GRAPH, url: "/" },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const t = await getT();
  const maintenanceState = readMaintenanceState(
    await fetchPublicSettings({ timeoutMilliseconds: MAINTENANCE_STATE_TIMEOUT_MILLISECONDS }),
  );
  return (
    <html
      lang={locale}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <SkipLink label={t("Aller au contenu")} />
        <I18nProvider locale={locale}>
          <ThemeProvider>
            <PreviewBanner />
            <MaintenanceGate initialState={maintenanceState}>{children}</MaintenanceGate>
            <SessionManager />
            <AgentSpaceGuard />
            <RealtimeNotifier />
          </ThemeProvider>
        </I18nProvider>
      </body>
    </html>
  );
}

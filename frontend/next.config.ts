import type { NextConfig } from "next";
import { securityHeaders } from "./lib/security/headers";

const nextConfig: NextConfig = {
  // Requis pour le Dockerfile multi-stage (production standalone)
  output: "standalone",

  // Variables d'environnement exposées côté client
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  },

  // Ancienne adresse de la liste des événements : liens déjà partagés
  // redirigés (filtres conservés, la requête suit la redirection).
  async redirects() {
    return [{ source: "/catalogue", destination: "/evenements", permanent: true }];
  },

  // Le navigateur appelle le site, qui relaie vers l'API. Évite le blocage
  // quand la page est ouverte en 127.0.0.1 et l'API en localhost.
  async rewrites() {
    const api = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";
    return [{ source: "/api/v1/:path*", destination: `${api}/:path*` }];
  },

  // CSP, HSTS (production) et protections contre le clickjacking et le MIME sniffing.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders({
          isProduction: process.env.NODE_ENV === "production",
          apiUrl: process.env.NEXT_PUBLIC_API_URL,
          realtimeUrl: process.env.NEXT_PUBLIC_REALTIME_URL,
          storageUrl: process.env.NEXT_PUBLIC_STORAGE_URL,
        }),
      },
    ];
  },

  // Optimisation des images
  images: {
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
        port: "9000",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;

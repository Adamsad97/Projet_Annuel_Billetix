import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
    exclude: ["e2e/**", "node_modules/**", ".next/**"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      include: [
        "lib/security/headers.ts",
        "lib/seo/routes.ts",
        "lib/auth/password-policy.ts",
        "lib/auth/age.ts",
        "lib/pricing/price-breakdown.ts",
        "lib/checkout/cart.ts",
        "lib/scan/offline-verify.ts",
      ],
    },
  },
  resolve: {
    alias: { "@": path.resolve(__dirname) },
  },
});

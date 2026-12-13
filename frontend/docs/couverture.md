# Couverture des tests unitaires frontend

Généré le 28 novembre 2026 avec `npm run test:cov` (Vitest 3.2.4, provider v8).

Périmètre : modules purs du lot qualité (sécurité HTTP, référencement, mot de passe, âge, prix, panier, QR hors ligne). Les pages React sont couvertes par Playwright, pas par ces tests.

| Fichier                          | Instructions | Branches | Fonctions |  Lignes |
| -------------------------------- | -----------: | -------: | --------: | ------: |
| Ensemble                         |      96,32 % |  75,55 % |     100 % | 96,32 % |
| `lib/auth/age.ts`                |        100 % |    100 % |     100 % |   100 % |
| `lib/auth/password-policy.ts`    |        100 % |     75 % |     100 % |   100 % |
| `lib/checkout/cart.ts`           |      92,59 % |  68,75 % |     100 % | 92,59 % |
| `lib/pricing/price-breakdown.ts` |        100 % |    100 % |     100 % |   100 % |
| `lib/scan/offline-verify.ts`     |      91,17 % |  66,66 % |     100 % | 91,17 % |
| `lib/security/headers.ts`        |      96,61 % |  88,88 % |     100 % | 96,61 % |
| `lib/seo/routes.ts`              |        100 % |    100 % |     100 % |   100 % |

18 tests, 7 fichiers, tous verts.

Relancer : depuis `frontend/`, `npm run test:cov`. Le HTML de couverture n'est pas versionné (`coverage/` est ignoré).

# Validation de la landing page LEANOR

Validation effectuée le 27 décembre 2026 sur le build de production local, avec Chromium et Lighthouse. Les captures utilisées par la page et les preuves visuelles de cette validation sont dans `reports/landing-page/captures/`.

## Résultats

| Vérification                           | Résultat                                                                                                                         |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript et build de la landing page | Réussis ; sortie isolée dans `dist-landing/`.                                                                                    |
| Application existante                  | Typecheck et build réussis ; le build continue d'écrire dans `dist/`.                                                            |
| Tests frontend existants               | 237 tests réussis dans 27 fichiers.                                                                                              |
| Responsive                             | Aucun débordement horizontal constaté à 375, 430, 768, 1366 et 1920 px.                                                          |
| Parcours navigateur                    | Navigation par ancres, menu mobile et fermeture avec Échap, FAQ, liens et captures vérifiés ; aucune erreur JavaScript observée. |
| Accessibilité Axe                      | Aucune violation détectée sur les vues desktop et mobile.                                                                        |
| Lighthouse mobile                      | Performance 95, Accessibilité 100, Bonnes pratiques 100, SEO 100.                                                                |
| Lighthouse desktop                     | Performance 100, Accessibilité 100, Bonnes pratiques 100, SEO 100.                                                               |

Les contrôles navigateur portent sur le build servi localement. Les captures produites sont `landing-desktop-complete.png` (1440 × 6465), `landing-desktop-hero.png` (1200 × 670), `landing-desktop-features.png` (1200 × 1885) et `landing-mobile-375.png` (375 × 7419). Elles montrent les vrais écrans réutilisés par la page et la landing page finale.

## Écart de test existant

Un test unitaire hors du périmètre de la landing page reste en échec : `tests/unit/traceMessages.test.ts`, test `stops on an endless trace`, qui expire également lorsqu'il est lancé seul. Les 240 autres tests unitaires passent. La landing page ne modifie pas le code de trace concerné.

## Installation et avertissements

L'installation npm standard a rencontré un conflit de peer dependency déjà présent entre Vite 8.4.3 et esbuild 0.25.12 ; les dépendances de validation ont été installées avec `--legacy-peer-deps`. Aucune nouvelle dépendance applicative n'a été ajoutée.

Le build de l'application existante conserve ses avertissements Vite préexistants sur `__dirname` dans `vite.config.ts` et sur le chunk JavaScript supérieur à 500 kB. Le build réussit ; ces avertissements ne sont pas causés par la vitrine.

## Lancement local et publication

- Développement : `npm run landing:dev`, puis `http://localhost:5174`.
- Aperçu du build : `npm run landing:preview`, servi sur `http://localhost:4174`.
- Build : `npm run landing:build`, fichiers produits dans `dist-landing/`.

Le dépôt ne configure pas de déploiement de la landing page. L'URL `http://localhost:4174` est un aperçu local, pas une URL publique ; aucune URL de production ou de démo hébergée n'est annoncée.

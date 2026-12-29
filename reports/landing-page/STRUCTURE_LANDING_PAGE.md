# Structure de la landing page — LEANOR

| Ordre | Section / ancre                      | Contenu et preuve produit                                                                                                                                                                                                          |
| ----- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Navigation                           | Logo LEANOR, ancres Présentation, Fonctionnalités, Fonctionnement, Avantages et FAQ, puis action vers la release publiée. Menu repliable sur mobile.                                                                               |
| 2     | Hero (`#presentation`)               | Promesse : rendre le chemin d'une preuve Lean 4 lisible. Texte précise qu'il s'agit d'explorer les réponses du vrai moteur Lean. Action vers la release Debian/Ubuntu et lien vers les captures. Capture réelle du cockpit validé. |
| 3     | Pourquoi LEANOR                      | Expliquer le problème d'un résultat de preuve opaque et la séparation entre observations, reconstructions et confirmation du noyau. Aucun chiffre inventé.                                                                         |
| 4     | Fonctionnalités (`#fonctionnalites`) | Composition éditoriale alternée : cockpit et pipeline, dépendances/axiomes, chronologie et découverte guidée. Chaque bénéfice est relié à un écran existant et présenté avec une capture réelle.                                   |
| 5     | Interface (`#interface`)             | Découverte en grand format du cockpit et de l'écran mobile ; légendes factuelles, images agrandissables.                                                                                                                           |
| 6     | Fonctionnement (`#fonctionnement`)   | Trois étapes vérifiables : ouvrir un projet, connecter Lean puis synchroniser, explorer les informations et leur statut.                                                                                                           |
| 7     | Avantages (`#avantages`)             | Traçabilité de la source, détails progressifs pour apprendre, interface FR/EN et usage local/documenté. Pas de comparaison concurrentielle non vérifiée.                                                                           |
| 8     | FAQ (`#faq`)                         | Nature du produit, utilisateurs, besoin de Lean, état de l'IA, systèmes de téléchargement, technologies et licence MIT.                                                                                                            |
| 9     | Dernier appel à l'action             | Résumé, lien vers la release v0.3.0 publiée et vers le dépôt GitHub. Pas de prétendue démo web hébergée.                                                                                                                           |
| 10    | Pied de page                         | Marque, courte description, ancres, dépôt et copyright à année dynamique.                                                                                                                                                          |

## Destinations

- **Release v0.3.0 :** `https://github.com/jeanpierrenouhailler-dot/leanor/releases/tag/v0.3.0`, publiée pour Debian/Ubuntu amd64 selon le README.
- **Dépôt :** `https://github.com/jeanpierrenouhailler-dot/leanor`.
- **Captures :** fichiers du dépôt `docs/reports/phase6/`, produits pour les rapports de validation de l'application.
- Aucune URL de démo hébergée ou de landing déployée n'est connue ; aucune n'est affichée comme disponible.

## Architecture

La vitrine est une app Vite/React indépendante dans `apps/landing`. Elle réutilise les dépendances existantes du workspace, sans backend, et produit `dist-landing/` afin de ne pas écraser le `dist/` utilisé par l'app web et le build Tauri. Les scripts racine explicitent son démarrage et son build. L'application existante conserve son point d'entrée.

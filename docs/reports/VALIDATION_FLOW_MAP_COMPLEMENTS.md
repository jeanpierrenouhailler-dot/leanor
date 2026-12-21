# Explorateur de validation — Compléments après la phase 4

Date : 21 décembre 2026. Trois fonctions demandées par le mainteneur. **État : validées par le mainteneur le 21 décembre 2026.** Aucune release publiée.

## 1. Historique conservé après la fermeture

Les versions d'une déclaration sont écrites dans la base locale du navigateur ou de la fenêtre de bureau (8 par élément, 200 éléments). À la réouverture, elles ne servent qu'à la comparaison : aucune carte et aucun statut ne s'affichent avant la réponse de Lean. Le panneau dit où elles sont gardées et permet de les oublier.

## 2. Explications de l'IA dans les exports

Une case du menu « Exporter », visible seulement s'il existe des explications, les joint au fichier. Elles sont dans des cadres à part sous la carte (SVG, PNG) ou dans `aiExplanations`, hors de `map` (JSON : `origin: "ai-proposal"`, `verifiedByLean: false`, modèle, et `forEarlierVersion` si l'élément a changé depuis).

## 3. Widgets `ProofWidgets4`

Sous-ensemble affiché sans exécuter de JavaScript : voir la [spécification](../specifications/LEAN_WIDGETS.md).

Deux comportements de Lean trouvés avec le vrai serveur et traités :

- à la colonne 0 d'une ligne, Lean répond pour la commande précédente ;
- `#html` n'est fourni que si le client annonce `hasWidgets`, ce qui remplace le texte des traces par « (trace) » dans les diagnostics. Le bridge réécrit ce texte.

## 4. Tests exécutés (Linux)

| Vérification                                                                                    | Résultat                                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run lint`, `npm run format:check`, `npm run build`, `npm run build:bridge`                 | réussis                                                                                                                                                                                                                                                |
| Tests unitaires, interface, sécurité et intégration (Lean 4.14.0)                               | 36 fichiers, 348 tests, tous réussis                                                                                                                                                                                                                   |
| `explorer.e2e.mjs`                                                                              | réussi, avec la page rechargée, l'historique relu puis oublié                                                                                                                                                                                          |
| `explorerAi.e2e.mjs` (OpenRouter remplacé localement)                                           | réussi, avec et sans explications jointes ; PNG relu sur capture                                                                                                                                                                                       |
| `widgets.e2e.mjs`                                                                               | réussi : dessin affiché ; script, image distante et action ignorés et signalés                                                                                                                                                                         |
| `explorerResilience.e2e.mjs`                                                                    | réussi                                                                                                                                                                                                                                                 |
| Vraie bibliothèque ProofWidgets4 (Lean 4.37.0-rc2, texte jamais enregistré dans `mathlib-demo`) | dans l'application (navigateur) : démos `Dynkin` et `Jsx`, panneau de preuve `HtmlDisplayPanel` affichés ; `InteractiveExpr` et `PenroseDiagram` signalés comme non affichés ; image distante non chargée ; aucune erreur de console ; projet inchangé |
| Traces comparées à `lean --json`                                                                | même contenu ; retours à la ligne parfois différents                                                                                                                                                                                                   |
| Fenêtre de bureau (Linux)                                                                       | historique retrouvé après fermeture et réouverture                                                                                                                                                                                                     |

## 5. Limites et non vérifié

- Les widgets qui ont besoin de leur JavaScript ne sont pas affichés.
- Le Markdown d'un widget est montré tel quel.
- La vraie bibliothèque a été essayée à la main dans le navigateur, pas dans la fenêtre de bureau. Le scénario automatique utilise un widget de test aux mêmes nom et données.
- L'historique dépend du chemin du projet : un projet déplacé ou renommé en commence un nouveau.
- Les explications de l'IA restent limitées à la session.
- Windows et macOS n'ont pas été essayés. Aucune réponse réelle d'OpenRouter n'a été demandée.
- La CI GitHub ne tourne pas, par choix du mainteneur (pas de facturation) : vérifications locales uniquement.

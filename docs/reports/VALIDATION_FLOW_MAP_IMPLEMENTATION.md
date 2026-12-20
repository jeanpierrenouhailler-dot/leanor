# Validation Flow Map — Rapport d'implémentation (Phase 1)

Date : 19 décembre 2026. Base : `dc50a25` (version 0.1.3). Rien n'est commité, poussé ni publié. Spécification : [VALIDATION_FLOW_MAP.md](../specifications/VALIDATION_FLOW_MAP.md).

## 1. Synthèse

La page **Explorateur** affiche la carte d'un théorème réel à partir des seules réponses de Lean : buts, tactiques, branches, erreurs et verdict, avec la provenance de chaque nœud et relation. La phase 2 fait l'objet d'un [rapport séparé](VALIDATION_FLOW_MAP_PHASE_2.md).

| Élément demandé | Statut |
| --- | --- |
| Sélection d'un théorème réel, code, position, hypothèses, but initial | IMPLÉMENTÉ |
| Étapes, sous-objectifs, branches, buts ouverts et fermés, erreurs | IMPLÉMENTÉ |
| Verdict de Lean, invalidation immédiate après modification | IMPLÉMENTÉ |
| Zoom, déplacement, ajustement, réinitialisation, repli, chemin surligné | IMPLÉMENTÉ |
| Détails, origine des relations, légende, accès au code | IMPLÉMENTÉ |
| Délai de saisie, annulation, reconnexion du bridge, texte conservé | IMPLÉMENTÉ |
| Textes FR et EN, clavier, thèmes clair et sombre, tablette et mobile | IMPLÉMENTÉ |
| Fonctionnement sans IA | IMPLÉMENTÉ (la page n'appelle jamais l'IA) |
| Grandes preuves | PARTIEL : 200 tactiques observées au plus |
| Fichier modifié hors de l'application | PARTIEL : suppression ou renommage vus à la demande suivante, contenu non relu |
| Terme de preuve, noyau, axiomes transitifs | NON IMPLÉMENTÉ : non observable par le serveur Lean, affiché comme tel |
| Bibliothèques, modules, dépendances | Hors phase 1, voir le rapport de la phase 2 |

## 2. État initial et architecture réutilisée

Au départ : 21 fichiers de test, 124 tests réussis. Réutilisés tels quels : client LSP et RPC du bridge, jeton et contrôles de chemin, flux WebSocket, `@lvl/ui`, `@lvl/math-renderer`, `@lvl/i18n`. `ProofTreeGraph` et `ProofFlowVisualizer` sont inchangés : ils suivent des positions du curseur, pas les bornes réelles des tactiques, et ne pouvaient pas porter la provenance demandée.

Un constat de l'audit a orienté le modèle : `documentSymbol` donne **le même genre à toutes les déclarations**. L'application classait donc une fonction comme un théorème. La nature vient maintenant des jetons sémantiques de Lean, ce qui corrige aussi la liste de l'espace de travail.

## 3. Fichiers

**Créés**

- `packages/proof-model/src/validationFlow.ts`, `buildValidationFlow.ts`
- `packages/lean-protocol/src/semanticTokens.ts`
- `packages/i18n/src/flowTranslations.ts`
- `packages/visualizations/src/ValidationFlowMap/` (12 fichiers)
- `services/lean-bridge/src/proofFlow.ts`
- `apps/web/src/useValidationFlow.ts`, `components/ExplorerView.tsx`, `components/SourcePanel.tsx`
- `tests/unit/validationFlow.test.ts`, `tests/integration/validationFlow.integration.test.ts`, `tests/frontend/validationExplorer.test.tsx`
- `tests/e2e/browser.mjs`, `explorer.e2e.mjs`, `explorerResilience.e2e.mjs`
- la spécification et ce rapport

**Modifiés**

- Bridge : `lspClient.ts` (nouvelles requêtes, état d'élaboration, `$/cancelRequest`), `bridgeService.ts`, `httpServer.ts` (`POST /proof-flow`), `types.ts`
- Web : `App.tsx`, `bridgeClient.ts`, `TopHeader.tsx`, `GuidedWorkflow.tsx`
- Paquets : `index.ts` de `proof-model`, `lean-protocol`, `i18n`, `visualizations` ; `types.ts` (champ facultatif `keyword`) ; `translations.ts`
- `tests/security/bridgeSecurity.test.ts` et la documentation existante

**Dépendances ajoutées ou retirées : aucune.** Aucun fichier de verrouillage modifié.

### Changements visibles hors de l'Explorateur

- Le menu compact s'affiche sous 1024 px au lieu de 768 px, car le cinquième lien débordait.
- Le parcours guidé s'ouvre replié sur la page Explorateur, et retrouve son état ailleurs.
- La perte du bridge est signalée sur toutes les pages ; un jeton refusé est renouvelé une fois.
- Une requête tardive ne renvoie plus à Lean un texte dépassé (récupération `-32801`).

## 4. Défauts trouvés et corrigés pendant le développement

1. `theorem q : 1 = 2 :=` en fin de fichier pouvait sembler validé : Lean place l'erreur **hors** de la déclaration. Une telle erreur lui est désormais rattachée.
2. Les étapes placées après une tactique en échec paraissaient exécutées : elles sont « non vérifiées ».
3. Changer de fichier ramenait au précédent, la synchronisation automatique rouvrant l'ancien. Le test qui le couvre échoue bien quand on retire la correction.
4. La signature montrait le Markdown brut de Lean.

## 5. Tests exécutés

Machine locale, Linux, Node 22.

| Vérification | Résultat |
| --- | --- |
| `npm run lint`, `npm run format:check` | réussis |
| `npm test` | 24 fichiers, 188 tests réussis, aucun ignoré (64 nouveaux) |
| Tests avec le vrai Lean | réussis avec Lean 4.14.0 ; fichier de la carte rejoué avec 4.37.1 : 12 sur 12 |
| `npm run build`, `npm run build:bridge` | réussis |
| `cargo test --locked --lib` | 2 tests réussis |
| `tests/e2e/smoke.e2e.mjs` | réussi |
| `tests/e2e/explorer.e2e.mjs` (Chromium, vrai Lean) | 14 contrôles réussis |
| `tests/e2e/explorerResilience.e2e.mjs` (version construite) | 8 contrôles réussis |
| Application desktop compilée, lancée sous Linux | page ouverte, Lean connecté, carte affichée, nœud sélectionné |

Les scénarios couvrent : bridge indisponible, perte de connexion, mort de Lean, modification pendant l'analyse, réponse obsolète, déclaration renommée, fichier renommé, preuve inachevée, `sorry`, et plus de 10 000 nœuds (placement seul).

Non-régression : les tests existants de la chronologie, de l'arbre de preuve, des sous-expressions, du bridge, de la visite guidée, de la bibliothèque et de l'IA passent sans modification de leurs attentes.

## 6. Vérifications non faites

| Point | Statut |
| --- | --- |
| Application desktop sous Windows et macOS | NON VÉRIFIÉ |
| Desktop Linux : modification du code, perte du bridge, installateurs | NON VÉRIFIÉ (affichage contrôlé sur un écran virtuel, avec une densité de pixels imposée) |
| Projet utilisant Mathlib | NON VÉRIFIÉ |
| Lecteur d'écran réel | NON VÉRIFIÉ (noms accessibles et clavier testés automatiquement) |
| Pincement sur un écran tactile réel | NON VÉRIFIÉ |
| Assistant IA avec une vraie clé | NON VÉRIFIÉ (tests automatisés seulement) |
| Fluidité du dessin sur une très grande preuve réelle | NON VÉRIFIÉ |

## 7. Risques et problèmes antérieurs

- Les règles dépendent de réponses du serveur Lean qui peuvent changer d'une version à l'autre. Les tests avec le vrai Lean sont le garde-fou, or **la CI GitHub ne s'exécute pas** actuellement.
- Un théorème « Validé » peut dépendre d'un `sorry` situé dans un fichier importé : la carte l'indique (« axiomes utilisés : non observable »).

Défauts **antérieurs à ce travail**, corrigés après la phase 1, le 19 décembre 2026, chacun avec un test de non-régression :

- **Lean restait en mémoire** après la fin d'une session où un fichier avait été rouvert. Deux causes : le fichier était rouvert sans être fermé, et Lean perdait alors la trace d'un de ses processus, qui l'empêchait de se terminer ; le signal d'arrêt n'atteignait que `lake`, pas Lean.
- Recharger la page laissait la session ouverte ; après deux rechargements, la limite de sessions bloquait la connexion.
- Le badge de l'espace de travail pouvait annoncer « vérifié » avant la fin du traitement. Confirmé avec Lean : `theorem t : 1 = 2`, précédé d'une commande de 4 s, était annoncé « vérifié » à 2,5 s.
- Après la fermeture de l'application desktop, le bridge et Lean continuaient de tourner. Arrêt vérifié sous Linux en mode dépôt et en mode installé ; NON VÉRIFIÉ sous Windows et macOS.

Encore ouvert :

- Sur mobile, les infobulles masquées de l'en-tête élargissent les autres pages.

## 8. Recommandations

1. MVP validé par le mainteneur le 19 décembre 2026 : la phase 2 peut être préparée.
2. Défauts des sessions, du badge et de l'application desktop (section 7) : corrigés.
3. Pour la phase 2 (dépendances), trancher la question de l'extension Lean (spécification, section 6) : `definition` et `hover` ne suffisent pas à établir des dépendances complètes.

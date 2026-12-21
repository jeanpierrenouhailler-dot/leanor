# Validation Flow Map — Rapport de la phase 4

Date : 20 décembre 2026. Phase livrée en trois lots, validés un par un ; **phase 4 terminée et validée par le mainteneur le 20 décembre 2026**. Les trois lots sont poussés sur `main`. Aucune release publiée. Fonctionnement : [spécification](../specifications/VALIDATION_FLOW_MAP.md).

| Lot | Contenu | État |
| --- | --- | --- |
| 1 | Recherche, filtres, mini-carte, vues débutant et expert | VALIDÉ le 20 décembre 2026 |
| 2 | Exports SVG, PNG et JSON, comparaison de versions | VALIDÉ le 20 décembre 2026 |
| 3 | Explications par l'IA | VALIDÉ le 20 décembre 2026 |

## 1. Lot 1

- **Rien n'est masqué en silence** : la recherche et les filtres estompent, ils ne retirent rien. Le nombre de filtres actifs reste affiché quand leur panneau est fermé.
- Les branches repliées sont fouillées aussi ; aller à un résultat déplie seulement ce qui le cache.
- Les trois cartes (projet, fichier, élément) en profitent.
- Les niveaux Découverte, Intermédiaire et Expert sont ceux de l'espace de travail, avec le même choix mémorisé. « Intermédiaire » garde l'affichage précédent des détails.
- Lean, le bridge et le calcul des statuts ne sont pas modifiés. Aucune dépendance ajoutée.

**Créés** : `search.ts`, `FlowSearch.tsx`, `FlowMiniMap.tsx` (carte), `useDisclosureLevel.ts`, `DisclosureLevelSwitch.tsx` (web, extraits de `WorkbenchView.tsx`). **Étendus** : `ValidationFlowMap`, `FlowCanvas`, `FlowToolbar`, `FlowNodeCard`, `FlowEdgePath`, `FlowInspector`, `StageBand`, `layout.ts`, `ExplorerView.tsx`, traductions, tests.

## 2. Lot 2

- **Exports** : bouton « Exporter » de la barre d'outils, pour les trois cartes. SVG et PNG montrent ce qui est affiché ; JSON contient toute la carte (format `lean-visual-lab/validation-map`, version 1). Chaque image porte la version du document, l'heure de lecture et la mention que seul Lean 4 établit la validité, ou, sur une carte périmée, qu'aucun statut n'est confirmé.
- **Confidentialité** : aucun réseau. Le JSON retire `documentUri` (chemin absolu du dossier, avec le nom d'utilisateur) ; il garde le chemin relatif, le code et les messages de Lean tels quels, ce que le menu signale.
- **Sécurité** : la politique de la fenêtre desktop (`default-src 'self'`) n'a pas été élargie. Le PNG est dessiné directement sur un canevas à partir de la même scène que le SVG. Tous les textes du SVG sont échappés ; il ne contient ni script, ni lien, ni image externe (test).
- **Comparaison** : section repliée sous la carte d'un élément. L'historique est gardé en mémoire, par élément, 8 versions au plus, et seulement pour les versions que Lean a terminées. Les éléments sont rapprochés par leur texte, jamais par les identifiants internes de Lean. Une version relue sans analyse ne remplace pas la même version analysée. Les dépendances ne sont comparées que si les deux listes sont complètes. Chaque version garde son verdict ; la comparaison est marquée « calculée par l'application ».
- Lean, le bridge et le calcul des statuts ne sont pas modifiés. Aucune dépendance ajoutée.

**Créés** : `exportMap.ts`, `FlowExport.tsx`, `VersionComparison.tsx` (carte), `compareFlows.ts` (modèle), `tests/unit/compareFlows.test.ts`, `tests/frontend/flowExport.test.tsx`, `tests/fixtures/flows.ts`. **Étendus** : `ValidationFlowMap.tsx`, `ExplorerView.tsx`, index des paquets, traductions, `explorer.e2e.mjs`.

## 3. Lot 3

- **Où** : section « Explication par l'IA » dans les détails d'une déclaration, d'un but, d'une étape, du verdict ou d'une constante utilisée. Elle est placée après tout ce que Lean rapporte, marquée « Proposition d'IA, non vérifiée par Lean » avec le modèle qui l'a écrite.
- **Réutilisation** : même assistant que l'espace de travail (`/ai/explain`, modèles `:free` uniquement, clé en mémoire du bridge). Le bridge accepte un champ `focus` de plus (liste fermée, refusé sinon), qui dit à l'assistant quel élément expliquer ; l'invite lui interdit en plus d'affirmer une dépendance que Lean n'a pas rapportée.
- **Ce qui est envoyé** est calculé par une fonction pure (`buildFlowAiRequest`) à partir de la carte : nom de la déclaration, code de l'élément, buts reliés et hypothèses, messages de Lean, statut. Jamais le chemin du dossier ; le panneau le dit avant l'envoi.
- **Rien n'est déduit de l'IA** : son texte ne crée ni nœud, ni relation, ni statut. Le bouton n'est proposé qu'une fois la version affichée vérifiée par Lean ; une explication d'un élément modifié depuis est signalée.
- **Défaut corrigé** : le délai du catalogue des modèles (8 s) et celui d'une explication (60 s) couvrent désormais la lecture complète de la réponse, et pas seulement l'arrivée des en-têtes. Un catalogue lent ne bloque plus les réglages : la liste de secours est utilisée.

**Créés** : `flowAiContext.ts` (modèle), `FlowAiExplanation.tsx` (web), `tests/unit/flowAiContext.test.ts`, `tests/e2e/explorerAi.e2e.mjs`, `tests/e2e/fakeOpenRouter.cjs` (remplaçant local d'OpenRouter pour les tests). **Étendus** : `openRouter.ts`, `httpServer.ts`, `FlowInspector.tsx`, `ValidationFlowMap.tsx`, `ExplorerView.tsx`, `App.tsx`, `bridgeClient.ts`, traductions, `openRouter.test.ts`, `bridgeSecurity.test.ts`, `flowExport.test.tsx`.

## 4. Tests exécutés (Linux)

| Vérification | Résultat |
| --- | --- |
| `npm run lint`, `npm run format:check`, `npm run build`, `npm run build:bridge` | réussis |
| `npm test` (Lean 4.14.0) | lot 1 : 29 fichiers, 292 tests ; lot 2 : 31 fichiers, 305 tests ; lot 3 : 32 fichiers, 314 tests, tous réussis |
| `explorer.e2e.mjs` (Chromium, vrai Lean) | réussi, avec la recherche, la mini-carte et les niveaux (lot 1), les trois fichiers réellement téléchargés et relus (JSON sans chemin du dossier, SVG, PNG valide) et une comparaison après une modification qui casse la preuve (lot 2) |
| `explorerResilience.e2e.mjs` | réussi (lots 1, 2 et 3) |
| `explorerAi.e2e.mjs` (Chromium, vrai Lean, OpenRouter remplacé localement) | réussi : panneau sans clé, explication d'une étape puis du verdict, carte inchangée, offre retirée après une modification, requêtes envoyées relues (aucun chemin de dossier) |
| Relecture visuelle | PNG exporté (1248 × 1072), panneau de comparaison et panneau d'explication relus sur capture |

**Échec intermittent de la phase 3, expliqué** : le test de l'assistant IA téléchargeait le vrai catalogue d'OpenRouter. Le 20 décembre, celui-ci mettait plus de 20 s à arriver. Le test n'utilise plus Internet.

**Défaut trouvé au lot 1, corrigé au lot 3** : le délai de `listFreeModels` ne couvrait pas la lecture de la réponse ; un catalogue lent bloquait les réglages de l'IA. Deux tests simulent désormais une réponse dont le corps n'arrive jamais.

## 5. Limites et non vérifié

- La recherche et les filtres sont remis à zéro en changeant de carte ou de page.
- La mini-carte n'est pas accessible au clavier, qui atteint déjà chaque élément par les flèches ; elle est masquée sous 480 px.
- Fluidité non mesurée sur une carte de plusieurs centaines d'éléments.
- **Téléchargement dans l'application de bureau** (vérifié le 21 décembre 2026) : sous Linux, SVG, PNG et JSON sont enregistrés dans le dossier Téléchargements depuis la vraie fenêtre. Sous macOS, le code du moteur (`wry` 0.58.2) montre qu'un téléchargement est annulé si la fenêtre ne déclare pas de gestionnaire, alors que l'Explorateur affichait « Fichier préparé ». La fenêtre en déclare désormais un, limité aux fichiers fabriqués par la page (`blob:`). **Le correctif n'a pas été essayé sur macOS ni Windows.**
- L'historique des versions était perdu en fermant l'application : fait depuis ([compléments](VALIDATION_FLOW_MAP_COMPLEMENTS.md)).
- Les dates de l'image suivent la langue du système, pas celle de l'application (comme ailleurs dans l'application).
- **Aucune explication réelle n'a été demandée à OpenRouter pendant ces tests** : le parcours utilise un remplaçant local, sans clé. La qualité des explications des modèles gratuits n'est donc pas évaluée ici ; l'envoi réel suit le même chemin que l'assistant de l'espace de travail.
- Les explications ne sont gardées que pour la session. Leur export a été ajouté depuis ([compléments](VALIDATION_FLOW_MAP_COMPLEMENTS.md)).
- Pas d'explication pour une relation, un fichier, un module ou la carte du projet : ces éléments n'ont pas de données de Lean à expliquer au-delà de ce que la carte affiche.
- Windows et macOS n'ont pas été essayés. Dans la fenêtre desktop (Linux), seuls l'ouverture du projet, la connexion à Lean, la carte du projet et ses exports l'ont été.
- **CI GitHub** : les jobs ne démarrent pas (paiement du compte refusé ou limite de dépenses atteinte). Les commits n'ont donc été vérifiés que localement, sous Linux.

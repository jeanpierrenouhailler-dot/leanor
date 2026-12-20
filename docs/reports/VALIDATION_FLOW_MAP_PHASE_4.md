# Validation Flow Map — Rapport de la phase 4

Date : 20 décembre 2026. Phase livrée en trois lots, validés un par un. Rien n'est commité, poussé ni publié. Fonctionnement : [spécification](../specifications/VALIDATION_FLOW_MAP.md).

| Lot | Contenu | État |
| --- | --- | --- |
| 1 | Recherche, filtres, mini-carte, vues débutant et expert | VALIDÉ le 20 décembre 2026 |
| 2 | Exports SVG, PNG et JSON, comparaison de versions | IMPLÉMENTÉ, en attente de validation |
| 3 | Explications par l'IA | NON COMMENCÉ |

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

## 3. Tests exécutés (Linux)

| Vérification | Résultat |
| --- | --- |
| `npm run lint`, `npm run format:check`, `npm run build`, `npm run build:bridge` | réussis |
| `npm test` (Lean 4.14.0) | lot 1 : 29 fichiers, 292 tests ; lot 2 : 31 fichiers, 305 tests, tous réussis |
| `explorer.e2e.mjs` (Chromium, vrai Lean) | réussi, avec la recherche, la mini-carte et les niveaux (lot 1), les trois fichiers réellement téléchargés et relus (JSON sans chemin du dossier, SVG, PNG valide) et une comparaison après une modification qui casse la preuve (lot 2) |
| `explorerResilience.e2e.mjs` | réussi (lots 1 et 2) |
| Relecture visuelle | PNG exporté (1248 × 1072) et panneau de comparaison relus sur capture |

**Échec intermittent de la phase 3, expliqué** : le test de l'assistant IA téléchargeait le vrai catalogue d'OpenRouter. Le 20 décembre, celui-ci mettait plus de 20 s à arriver. Le test n'utilise plus Internet.

**Défaut trouvé, non corrigé** : dans `openRouter.ts`, le délai de 8 s de `listFreeModels` ne couvre pas la lecture de la réponse. Un catalogue lent bloque les réglages de l'IA. Ce code est antérieur à l'Explorateur.

## 4. Limites et non vérifié

- La recherche et les filtres sont remis à zéro en changeant de carte ou de page.
- La mini-carte n'est pas accessible au clavier, qui atteint déjà chaque élément par les flèches ; elle est masquée sous 480 px.
- Fluidité non mesurée sur une carte de plusieurs centaines d'éléments.
- **Téléchargement dans l'application de bureau non vérifié** : l'export utilise un lien de téléchargement du navigateur. L'application Tauri ne déclare aucun traitement des téléchargements ; selon le moteur web du système (WebKitGTK, WKWebView, WebView2), le fichier peut ne pas être enregistré. À essayer sur chaque système ; sinon, passer par la boîte « Enregistrer sous » de Tauri.
- L'historique des versions est perdu en fermant l'application ; il n'est pas écrit sur le disque.
- Les dates de l'image suivent la langue du système, pas celle de l'application (comme ailleurs dans l'application).
- Windows, macOS et la fenêtre desktop n'ont pas été essayés.

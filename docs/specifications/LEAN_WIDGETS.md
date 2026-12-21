# Widgets Lean (`ProofWidgets4`)

L'espace de travail affiche, sous l'état de preuve, les widgets que Lean fournit à la ligne du curseur. C'est un **sous-ensemble** de `ProofWidgets4`, pas un remplacement de l'InfoView de VS Code.

## Principe

Un widget est un module JavaScript écrit par une bibliothèque, accompagné de données. Lean Visual Lab **n'exécute jamais ce JavaScript** et n'élargit pas la politique de sécurité de la fenêtre. Il dessine les données des widgets qui ne sont que du contenu.

| Contenu | Affichage |
| --- | --- |
| `#html`, `HtmlDisplay`, `HtmlDisplayPanel` (dont `#widget` et `with_panel_widgets`) | dessiné : HTML et SVG d'une liste fermée |
| `InteractiveCode` dans ce contenu | code en texte |
| `MarkdownDisplay` dans ce contenu | source Markdown, non mise en forme |
| Autre composant dans ce contenu | cadre « Composant interactif non affiché » |
| Tout autre widget (Penrose, Recharts, graphes, `conv?`, sélection de buts…) | nommé, avec le texte de remplacement de Lean s'il existe |

Ne sont jamais transmis à l'interface : scripts, styles globaux, cadres, gestionnaires d'événements, liens, images et toute valeur qui charge une ressource (`url(…)`). Chaque retrait est signalé sous le widget. Un widget n'est pas un verdict : il ne change aucun statut.

## Fonctionnement

- `POST /api/bridge/widgets` `{sessionId, relativePath, version, line, character}` → `{documentVersion, widgets}`. Refusé si la version n'est plus la bonne (`STALE_DOCUMENT`) ou si Lean n'a pas fini (`ELABORATION_PENDING`).
- Deux sources : `Lean.Widget.getWidgets` (panneaux) et `Lean.Widget.getInteractiveDiagnostics` (widgets d'un message, comme `#html`).
- À la colonne 0, Lean répond pour la commande précédente : le bridge interroge juste après le premier caractère de la ligne.
- `services/lean-bridge/src/leanWidgets.ts` reconstruit l'arbre à partir des listes fermées (20 widgets, 4 000 nœuds, 60 niveaux, 400 000 caractères au plus) ; `LeanWidgetsCard.tsx` le dessine avec React, sans `innerHTML`.
- `useLeanWidgets.ts` abandonne la réponse dès que le curseur ou le texte change.

### Option `hasWidgets` et traces

Lean n'inclut les widgets dans les messages que si le client annonce `hasWidgets`. Il remplace alors le texte des traces (`set_option trace…`) par « (trace) » dans les diagnostics ordinaires. `traceMessages.ts` le réécrit à partir de la réponse structurée de Lean. Un test compare le résultat à celui du compilateur : même contenu, avec parfois d'autres retours à la ligne. Au-delà de 3 000 traces, la suite est remplacée par « … » ; si la correspondance n'est pas certaine, « (trace) » reste affiché.

## Étendre

Ajouter un élément ou un attribut dans les listes de `leanWidgets.ts`, avec un cas dans `tests/unit/leanWidgets.test.ts`. Ne jamais y mettre ce qui exécute, charge ou navigue, ni `class` et `id`, qui atteindraient les styles de l'application.

# Validation Flow Map — Explorateur de validation

Carte interactive du parcours d'un théorème : son énoncé, les buts que Lean demande de démontrer, les tactiques qui les ferment ou les remplacent, et le verdict de Lean. Un théorème à la fois (phase 1), complété à la demande par ses dépendances et ses axiomes (phase 2), avec les étapes de sa validation (phase 3). Deux cartes plus larges y mènent : celle des fichiers du projet et celle des déclarations d'un fichier.

## 1. Guide d'utilisation

1. Ouvrir la page **Explorateur**, puis le projet de démonstration (ou un projet approuvé) et **Connecter Lean**.
2. Choisir le **fichier** puis l'**élément**. Les théorèmes, lemmes et exemples sont séparés des autres déclarations, qui n'ont pas de preuve à explorer.
3. Cliquer sur un **nœud** pour voir son code, ses hypothèses, ses diagnostics et sa provenance ; sur une **relation** pour savoir pourquoi elle est affichée.
4. « Voir dans le code » place le curseur dans le code source sous la carte ; « Ouvrir dans l'espace de travail » garde la position.
5. Modifier le code : la carte perd aussitôt ses statuts, le texte est envoyé à Lean après 0,7 s de pause, puis la nouvelle carte s'affiche à la même place.
6. **Analyser les dépendances** ajoute à la carte ce que l'énoncé et la preuve utilisent, regroupé par fichier, bibliothèque et module. Les bibliothèques sont repliées au départ. Le bandeau indique si la preuve repose sur un « sorry » caché ou sur un axiome ajouté.
7. La bande **Étapes de la validation**, au-dessus de la carte, indique ce que Lean a confirmé, de la lecture du fichier au noyau. Cliquer sur une étape affiche son explication et les messages de Lean. Avant l'analyse, certaines étapes sont « non observables » : le serveur Lean ne les rapporte pas.
8. Le fil **Projet › Fichier › Élément**, en haut de la page, change de niveau :
   - **Projet** : les fichiers Lean et leurs imports. La lecture est automatique et n'exécute aucune preuve.
   - **Fichier** : les déclarations et celles qu'elles utilisent, après **Analyser le fichier**.
   - **Élément** : la carte détaillée d'un théorème.

   Les flèches vont de l'élément qui utilise vers l'élément utilisé. Le panneau de détails d'un nœud ouvre le niveau suivant.
9. **Rechercher dans la carte** (`/`) et **Filtres** : les éléments hors critères sont estompés, jamais retirés. `Entrée` et `Maj + Entrée` passent d'un résultat à l'autre, et déplient les branches qui les cachent. Les mots cherchés doivent tous apparaître dans le nom, le but, les hypothèses, la tactique ou la signature ; la casse et les accents sont ignorés. Les filtres portent sur le type d'élément, le statut et la provenance.
10. La **mini-carte** apparaît quand une partie de la carte est hors de vue (fenêtre d'au moins 480 px). Un clic ou un glissement y déplace la carte ; un bouton de la barre d'outils la masque.
11. **Découverte, Intermédiaire, Expert** : le même réglage que dans l'espace de travail, mémorisé. « Découverte » place l'explication en premier et replie les détails techniques ; « Expert » ajoute les données brutes (identifiants, règle, positions). Les statuts, avertissements et limites restent visibles à tous les niveaux.
12. **Exporter** (barre d'outils) : **SVG** et **PNG** reproduisent la carte affichée (branches repliées signalées « + n masqués »), avec la version du document, l'heure de lecture et la mention que seul Lean 4 établit la validité ; sur une carte périmée, la mention dit qu'aucun statut n'est confirmé. **JSON** contient toutes les données de la carte, branches repliées comprises. Le fichier est préparé sur l'ordinateur, sans réseau ; il contient le code et les messages de Lean, mais pas le chemin du dossier. Une très grande carte est réduite en PNG (8 000 px de côté au plus) ; le message le signale. Quand des éléments ont une explication de l'IA, une case permet de les **joindre** (cochée d'avance) : sous la carte, dans des cadres à part intitulés « propositions, non vérifiées par Lean » pour SVG et PNG ; dans une section `aiExplanations` hors de `map` pour JSON.
13. **Comparer avec une version précédente** (sous la carte d'un élément) : chaque fois que Lean termine une version de la déclaration, elle est gardée sur cet ordinateur (8 au plus), y compris après la fermeture de l'application ; « Oublier cet élément » et « Oublier tous les éléments » l'effacent. Choisir une version montre le verdict avant et après, si l'énoncé a changé, les lignes de code ajoutées ou retirées, les étapes de validation, étapes de preuve, buts, dépendances et axiomes ajoutés, retirés ou dont le statut a changé. Un élément présent dans la version affichée s'ouvre d'un clic. Les dépendances et axiomes ne sont comparés que si les deux versions ont été analysées entièrement. La comparaison est **calculée par l'application** ; chaque version garde le verdict que Lean lui a donné, et aucune n'est déclarée juste par comparaison.
14. **Explication par l'IA** (détails d'une déclaration, d'un but, d'une étape, du verdict ou d'une constante utilisée) : « Expliquer cet élément » demande à l'assistant pédagogique (modèle gratuit OpenRouter, configuré dans les Paramètres) une explication en langage courant. Elle est marquée « Proposition d'IA, non vérifiée par Lean », placée après tout ce que Lean rapporte, et ne change aucun statut. Le bouton n'apparaît qu'une fois la version affichée vérifiée par Lean. Sont envoyés : le nom de la déclaration, le code de l'élément, les buts que la carte lui relie et leurs hypothèses, ses messages de Lean (tous pour la déclaration et le verdict) et son statut ; jamais le chemin du dossier ni le reste du projet. L'explication est gardée pour la session ; si l'élément change, elle est signalée « écrite pour une version précédente ».

| Action | Souris / tactile | Clavier (carte active) |
| --- | --- | --- |
| Se déplacer dans la carte | glisser, molette | flèches (de nœud en nœud) |
| Zoomer | Ctrl + molette, pincer | `+` `−` |
| Ajuster / réinitialiser | barre d'outils | `F` / `0` |
| Replier ou déplier une branche | pastille sous le nœud | `C` |
| Rechercher | champ de la barre d'outils | `/`, puis `Entrée` |
| Détails / désélection | clic / clic sur le fond | `Entrée` / `Échap` |

### Statuts

| Statut | Signification exacte |
| --- | --- |
| **Validé** | Lean a terminé **cette version** du fichier ; la déclaration est connue de Lean, sans erreur, sans `sorry`, et aucune déclaration précédente du fichier n'est en erreur ni admise. Après l'analyse des dépendances : elle ne dépend d'aucun `sorry` ni d'aucun axiome ajouté, où qu'ils soient. |
| **En cours (observé)** | Lean rapporte cet état, mais n'accepte pas (ou pas encore) la déclaration entière. |
| **Erreur** | Lean signale une erreur à cet endroit, ou son noyau refuse la déclaration (ou une autre dont elle dépend) lors de l'analyse. |
| **Avertissement** | `sorry`, avertissement, problème en amont dans le fichier, erreur juste après la déclaration, `sorry` ou axiome ajouté trouvé par l'analyse des dépendances. |
| **Non vérifié** | Rien n'est confirmé : code modifié, Lean déconnecté, étape sans état rapporté, étape placée après une erreur. |
| **Non applicable** | La notion n'a pas de sens (un axiome n'a pas de preuve). |
| **Pédagogique** | Explication écrite par l'application, dans un encadré à part. |
| **IA** | Explication d'un élément par l'assistant, à la demande, dans un encadré « Proposition d'IA » placé après les données de Lean. **Elle n'ajoute ni nœud, ni relation, ni statut.** |

Chaque statut a une icône et un libellé : la couleur n'est jamais le seul indice. Après une modification, les nœuds passent en bordure pointillée.

## 2. Architecture

```text
Lean (lean --server)
  └─ services/lean-bridge   lspClient.ts (requêtes), proofFlow.ts (observation d'une déclaration)
       └─ packages/proof-model   buildValidationFlow.ts (fonction pure : observation → graphe)
            └─ POST /api/bridge/proof-flow
                 └─ apps/web   useValidationFlow.ts (synchronisation), ExplorerView.tsx (page)
                      └─ packages/visualizations/src/ValidationFlowMap (affichage seul)
```

- **Les statuts sont calculés dans `proof-model`, côté bridge**, à partir des réponses de Lean. L'interface ne peut que les retirer (`markFlowStale`), jamais en accorder.
- `ValidationFlowMap` ne contient aucune logique formelle : `layout.ts` (placement, navigation), `viewport.ts` (zoom, cadrage), `FlowCanvas`, `FlowNodeCard`, `FlowEdgePath`, `FlowToolbar`, `FlowInspector`, `FlowLegend`, `search.ts` (recherche et filtres, fonctions pures), `FlowSearch`, `FlowMiniMap`, `exportMap.ts` (scène commune au SVG et au PNG, JSON ; fonctions pures sauf le dessin PNG), `FlowExport`, `VersionComparison`.
- Explications par l'IA : `flowAiContext.ts` (`proof-model`, fonctions pures `aiFocusOf` et `buildFlowAiRequest` : ce qui est envoyé), `POST /api/bridge/ai/explain` (champ `focus`), `FlowAiExplanation.tsx` (web), placé par `nodeExtra` dans `FlowInspector`.
- Comparaison de versions : `compareFlows.ts` (`proof-model`, fonctions pures `recordVersion`, `earlierVersions`, `compareFlows`).
- Dépendances : `dependencyProbe.ts` (programme Lean), `dependencyAnalysis.ts` (exécution), `attachDependencies.ts` (modèle, fonction pure), `useFlowDependencies.ts` et `DependencyBar.tsx` (interface).
- Étapes : `validationStages.ts` (modèle, fonctions pures), `StageBand.tsx` (affichage).
- Cartes du projet et d'un fichier : `projectGraph.ts` (modèle, fonctions pures `buildProjectGraph` et `buildFileGraph`), `layoutGraph` dans `layout.ts` (placement en couches), `useProjectGraph.ts` et `GraphBar.tsx` (interface).
- Aucune dépendance ajoutée. Le graphe d'une preuve est presque un arbre : un placement en arbre de 200 lignes suffit. React Flow et ELK ont été écartés pour la phase 1 (poids, styles et accessibilité à refaire). Les dépendances, regroupées, gardent la forme d'un arbre ; les cartes du projet et d'un fichier utilisent un placement en couches, écrit dans le même fichier.

## 3. Modèle de données

`packages/proof-model/src/validationFlow.ts`. `ValidationFlow` contient `nodes`, `edges`, `stages`, `diagnostics`, `limitations`, `documentVersion`, `elaboration`, `freshness` et `capturedAt`. Tout élément porte `id`, `label`, `status`, `statusReason`, `provenance`, `confidence`, `documentVersion`, `capturedAt` ; tout nœud ajoute `filePath`, `range`, `code`, `diagnosticIds`.

| Type | Origine |
| --- | --- |
| `TheoremNode`, `DefinitionNode`, `ProofGoalNode`, `ProofStepNode`, `ValidationNode`, `ProofEdge` | `buildValidationFlow` |
| `FileNode`, `LibraryNode`, `ModuleNode`, `DependencyEdge`, et les constantes utilisées (`TheoremNode` ou `DefinitionNode` avec un champ `dependency`) | `attachDependencies`, à la demande |
| `FileNode`, `LibraryNode`, `ModuleNode` (module introuvable), `ImportEdge` | `buildProjectGraph`, carte du projet |
| `TheoremNode`, `DefinitionNode`, `FileNode`, `DependencyEdge` | `buildFileGraph`, carte d'un fichier |
| `FunctionNode`, `PedagogicalEdge` | **déclarés seulement** : rien ne les fabrique |

Les identifiants dérivent du code de l'élément, pas de son numéro de ligne : une modification ailleurs dans le fichier conserve la sélection et les branches repliées.

## 4. Sources Lean

| Information | Requête | Remarque |
| --- | --- | --- |
| Déclarations et bornes | `textDocument/documentSymbol` | donne le même genre à toutes les déclarations |
| Nature (`theorem`, `def`…), tactiques, `sorry` | `textDocument/semanticTokens/full` | seul moyen fiable de distinguer un théorème d'une fonction |
| Bornes exactes et documentation d'une tactique, signature | `textDocument/hover` | |
| Buts avant et après | `Lean.Widget.getInteractiveGoals` | au début et à la fin de la tactique |
| Terme ou tactique | `$/lean/plainTermGoal` | écarte `fun` et autres syntaxes de terme |
| Verdict | `publishDiagnostics` + `$/lean/fileProgress` | pour la version exacte demandée |

Vérifié avec Lean 4.14.0 et 4.37.1. Au plus 200 tactiques sont observées par déclaration, 8 requêtes à la fois.

## 5. Provenance des relations

Une relation n'existe que si des états rapportés par Lean la justifient. On compare les identifiants de but (`mvarId`), jamais les noms ni les textes.

| Règle (`FlowRule`) | Justification | Catégorie |
| --- | --- | --- |
| `block-initial-goal` | but rapporté à l'entrée du bloc `by` | directe |
| `goal-removed-by-step` | présent avant l'étape, absent après | calculée |
| `goal-added-by-step` | absent avant l'étape, présent après | calculée |
| `goal-first-seen-after-step` | apparaît au début de l'étape suivante, contiguë dans la même séquence | calculée |
| `goal-first-seen-inside-step` | apparaît à l'intérieur de l'étape | calculée |
| `goal-unchanged-by-step` | premier but avant l'étape, inchangé après | calculée |
| `step-inside-declaration` | étape située dans la déclaration, sans but associé | directe |
| `goal-origin-unobserved` | but rapporté sans origine observable (trait pointillé) | indisponible |
| `constant-in-term` | constante présente dans l'énoncé ou le terme de preuve | directe |
| `module-membership` | module où Lean situe la constante | directe |
| `file-in-project` | fichier présent dans le dossier ; statut tiré de l'en-tête lu par Lean | calculée |
| `import-in-header` | import lu par Lean et associé à un fichier par sa recherche de modules | directe |
| `imports-grouped` | modules importés, regroupés par premier élément de leur nom | calculée |
| `module-lookup` | import lu par Lean, sans source ni fichier compilé correspondant | directe |
| `constant-in-declaration` | constantes utilisées, rattachées aux déclarations par leur position | calculée |
| `constants-grouped` | regroupement par fichier ou par premier élément du nom de module | calculée |
| `environment-verdict` | diagnostics + axiomes lus dans l'environnement | calculée |
| `diagnostics-verdict` | fin du traitement + diagnostics + absence de `sorry` | calculée |
| `stage-from-server` | avancement du fichier + diagnostics | calculée |
| `stage-from-analysis` | messages de Lean, commande par commande, et terme enregistré | calculée |
| `stage-from-kernel` | réponse du noyau à la seconde vérification | directe |
| `stage-unobserved` | étape que Lean ne rapporte pas | indisponible |

La comparaison de versions n'ajoute aucune relation à la carte. Elle rapproche les éléments de deux cartes par leur texte (tactique, but et hypothèses, nom de constante), dans l'ordre (plus longue sous-suite commune), jamais par `mvarId`, qui change à chaque vérification. Un élément répété ou déplacé peut donc apparaître retiré puis ajouté.

Les cinq familles de provenance (directe de Lean, calculée sur des données de Lean, pédagogique, indisponible, proposition d'IA) ne sont jamais fusionnées.

## 6. Ce que Lean ne laisse pas observer

- **Contrôle du noyau** : le serveur ne le rapporte pas. Il est « non observable » jusqu'à l'analyse, qui le refait. **Avant l'analyse, une déclaration ajoutée en contournant le noyau (`debug.skipKernelTC`) est encore affichée « Validé » à tort.** Après l'analyse, elle l'est encore si le contournement se trouve dans un fichier importé.
- **Étape d'origine d'une erreur** : le serveur ne la donne pas. L'analyse la donne. Elle n'est jamais déduite du texte d'un message.
- **Axiomes et `sorry` des fichiers importés** : le serveur ne les signale pas. Ils ne sont connus qu'après l'analyse des dépendances.
- **Preuve par terme** : aucune étape intermédiaire.
- **`case x =>`** renomme le but : son origine est affichée comme non observée.
- **`repeat`** et autres tactiques itératives : Lean fusionne les états des passages ; seule la tactique extérieure est affichée.
- **Tactique non documentée** : seule la position du mot-clé est connue.
- **Bloc `mutual`** : ses déclarations sont absentes du plan du document, donc non proposées.
- **Import cassé** : aucune déclaration n'est listée ; la bande d'étapes affiche l'erreur de Lean.

## 7. Analyse des dépendances

Le bridge lance `lake env lean --run` sur un programme Lean (`dependencyProbe.ts`), avec une **copie temporaire** du texte affiché. Ce programme élabore le texte, puis lit l'environnement de Lean : constantes de l'énoncé, constantes du terme de preuve, module de chacune, axiomes transitifs (`Lean.collectAxioms`). Il est interprété : rien n'est compilé ni écrit dans le projet.

- **Constantes générées par Lean** pour la preuve (`auto._proof_1`, `m1.match_1`) : remplacées par ce qu'elles utilisent elles-mêmes.
- **Énoncé et preuve** : chaque constante indique où elle est utilisée. La preuve contient aussi ce que les tactiques ajoutent.
- **Origine d'un `sorry`** : cherchée pour chaque dépendance pendant 10 s au plus ; au-delà, la dépendance est « non vérifiée ».
- **Verdict** : une erreur n'est jamais levée. Un refus du noyau donne toujours « Erreur ». Un doute dû à une déclaration voisine est levé si la déclaration ne dépend pas de `sorryAx`, car Lean y fait dépendre toute déclaration en échec.
- **Axiomes standard** : `propext`, `Classical.choice`, `Quot.sound`. Tout autre axiome, y compris celui de `native_decide`, donne un avertissement.

Garde-fous : projet approuvé (revérifié à chaque analyse), une seule analyse à la fois, 180 s au plus, annulation qui arrête tout le groupe de processus, 500 dépendances affichées au plus. Le résultat est **écarté** si la seconde élaboration ne donne pas les mêmes lignes d'erreur que le serveur, par exemple à cause d'options du `lakefile`.

Limites : une différence d'options qui ne change aucune erreur n'est pas détectée ; un `example` n'a pas de constante, donc pas de dépendances (ses étapes, elles, sont affichées) ; dans un bloc `mutual`, les appels réciproques disparaissent du terme compilé ; si le bridge est tué brutalement, l'analyse en cours se termine seule et peut laisser un dossier temporaire.

### Étapes de la validation

| Étape | Avant l'analyse | Après l'analyse |
| --- | --- | --- |
| Lecture et imports | confirmée si Lean a listé la déclaration ; échouée si l'en-tête est illisible ou un import introuvable | identique |
| Analyse syntaxique | confirmée sans erreur ; sinon non observable | erreurs de syntaxe, séparées des autres par Lean |
| Résolution des noms | confirmée sans erreur ; sinon non observable | noms inconnus, si cette version de Lean les marque |
| Élaboration | confirmée sans erreur ; sinon non observable | erreurs de la commande |
| Terme | non observable | complet, incomplet (`sorry`) ou absent |
| Noyau | non observable | accepté ou refusé par une seconde vérification |
| Diagnostics | messages du serveur | identique |

- **L'ordre est une simplification**, rappelée dans la page : Lean alterne analyse syntaxique et élaboration, commande par commande, et résout les noms pendant l'élaboration. Les étapes sont indépendantes : une erreur peut laisser un terme complet.
- **Seconde vérification** : les constantes du fichier dont dépend la déclaration sont redonnées au noyau (`Lean.Replay`) dans un environnement qui ne contient que les imports. Un refus n'est retenu que si le noyau refuse aussi une copie de la déclaration dans l'environnement complet, pour ne pas accuser une preuve correcte. Dans le doute : « non observable ».
- **`sorry`** : le noyau accepte un tel terme. Pour ne pas laisser croire à une preuve, l'étape est « non applicable ».
- **`native_decide`** : avec Lean 4.14.0, la seconde vérification ne conclut pas.
- **Noms inconnus** : marqués par Lean 4.36.0 et 4.37.1, pas par 4.14.0. L'étape est alors « non observable » et le message reste sous « Élaboration ».
- **Carte d'un fichier** : les refus du noyau y apparaissent aussi. La vérification s'arrête après 20 s ; le reste est signalé comme non conclu.

### Cartes du projet et d'un fichier

Le même programme Lean a deux autres modes, avec les mêmes garde-fous.

- **Projet** (`POST /proof-flow/project`, `{sessionId}`) : `Lean.Elab.parseImports` lit l'en-tête de chaque fichier, avec le texte non enregistré des documents ouverts. Chaque module est associé à un fichier par la recherche de Lean dans `LEAN_SRC_PATH`, fourni par Lake. Le nom d'un fichier n'est jamais deviné.
- **Fichier** (`POST /proof-flow/file`, `{sessionId, relativePath, version}`) : le texte est élaboré une seconde fois, puis chaque constante située dans le fichier donne les constantes du projet qu'elle utilise. Un constructeur, une projection ou un récurseur est rattaché à la déclaration dont les bornes contiennent sa position.

**Aucun fichier n'est jamais « Validé »** sur la carte du projet : lire des imports ne vérifie pas un contenu. Sur la carte d'un fichier, une déclaration n'est « Validée » que sans erreur et sans dépendance à un `sorry` ni à un axiome ajouté.

Limites, affichées dans le panneau de détails :

- `Init`, importé automatiquement, est masqué ; les éléments des bibliothèques n'apparaissent pas sur la carte d'un fichier.
- 500 fichiers et 400 déclarations affichés au plus.
- Le serveur Lean ne liste pas les déclarations d'un bloc `mutual`. La carte les prend dans l'environnement de Lean, mais elles n'ont pas de carte détaillée et leurs appels réciproques n'apparaissent pas.
- Un `example` apparaît sans lien : Lean ne le conserve pas.
- `lakefile.lean` est exclu : c'est la configuration de Lake. Les dossiers au-delà de 12 niveaux sont ignorés.
- La carte du projet montre son état au moment de la lecture. Elle est relue à chaque ouverture du niveau ou par « Relire les imports ».

## 8. Synchronisation

- L'interface distingue le texte affiché du texte que **Lean détient** (`leanSync`). Dès qu'ils diffèrent, la carte est dégradée **dans le même rendu**.
- Un seul envoi à la fois, 700 ms après la dernière frappe ; les textes intermédiaires ne sont pas envoyés.
- Une demande devenue inutile est annulée (`AbortController` → fermeture HTTP → `$/cancelRequest`), et sa réponse est ignorée même si elle arrive.
- Le bridge refuse de répondre pour une autre version que celle demandée.
- Perte du bridge : vérification toutes les 2 s, nouveau jeton, texte non enregistré conservé. **Lean n'est jamais relancé sans l'utilisateur.**

`/proof-flow/dependencies` ajoute `ANALYSIS_BUSY` (409), `ANALYSIS_TIMEOUT` (504), `DEPENDENCIES_UNSUPPORTED` et `DEPENDENCIES_MISMATCH` (422). Chacun est expliqué dans le bandeau, et la carte garde les réponses du serveur.

| Code de `/proof-flow` | HTTP | Effet dans l'interface |
| --- | --- | --- |
| `ELABORATION_PENDING` | 409 | nouvelle demande (0,5 à 3 s) |
| `STALE_DOCUMENT`, `DOCUMENT_NOT_OPEN` | 409 | nouvelle synchronisation |
| `SESSION_NOT_FOUND` | 404 | « Lean non connecté » |
| `FILE_NOT_FOUND` | 404 | « Fichier supprimé ou renommé » |
| `DECLARATION_NOT_FOUND` | 404 | « Élément absent de cette version » |
| `HEADER_FAILED` | 422 | « Imports du fichier en échec », avec les étapes et le message de Lean |

Limite : un fichier modifié **hors de l'application** n'est pas relu ; sa suppression est vue à la demande suivante (« Actualiser »).

### Historique des versions

`versionHistory.ts` garde les versions dans la base locale du navigateur ou de la fenêtre de bureau (IndexedDB, `lvl-version-history`) : 8 versions par élément, 200 éléments au plus, les plus anciens étant oubliés. La clé est le dossier du projet, le fichier et la déclaration : un projet renommé ou déplacé, ou une déclaration renommée, commence un nouvel historique.

Une version relue ne sert **qu'à la comparaison** : elle ne remplace jamais la carte, qui attend toujours Lean, et garde le verdict et la date de sa vérification. Un enregistrement d'un autre format est ignoré ; changer `ValidationFlow` impose d'augmenter `FORMAT`. Si le stockage est refusé, le panneau le dit et l'historique dure le temps de la page.

## 9. Grandes preuves

Au-delà de 200 nœuds, les branches profondes sont repliées au départ. Au-delà de 150 nœuds visibles, seuls ceux proches de la fenêtre sont dessinés. Sous 55 % puis 30 % de zoom, les nœuds se réduisent à leur titre puis à leurs icônes.

## 10. Guide du développeur

- **Nouvelle règle de relation** : l'ajouter à `FlowRule`, l'appliquer dans `relateGoals`, la décrire dans `flowTranslations.ts` (FR **et** EN) et dans la section 5.
- **Nouveau statut ou motif** : `computeVerdict` est le seul endroit qui accorde « Validé ». Ajouter un cas à `tests/unit/validationFlow.test.ts` **et** un cas avec le vrai Lean.
- **Nouveau type d'élément** : lui donner une famille dans `familyOf` (`search.ts`).
- **Nouveau motif d'étape** : l'ajouter à `FlowStageReason`, à `validationStages.ts` et aux textes FR **et** EN, avec un cas dans `tests/unit/validationStages.test.ts`.
- **Nouveau type de nœud** : compléter `KIND_ICONS`, `nodeTitle`, `nodeSummary`, puis `FlowInspector`.
- **Nouvelle version de Lean** : lancer les tests d'intégration avec elle. Les écarts d'API se traitent dans `dependencyProbe.ts` avec `whenDefined%` et `firstOf%`.
- **Export** : le PNG est dessiné sur un canevas à partir de la même scène que le SVG, sans image intermédiaire : la politique de sécurité de la fenêtre desktop n'a pas à autoriser `blob:` pour les images. Tout texte passe par `escapeXml`. Le JSON retire `documentUri`.
- **IA** : l'assistant ne reçoit que ce que `buildFlowAiRequest` extrait de la carte, dans les limites acceptées par le bridge. Son texte n'est jamais relu pour créer un nœud, une relation ou un statut. L'invite lui interdit d'affirmer une dépendance que Lean n'a pas rapportée et de déclarer une preuve valide.
- Ne jamais analyser le texte source pour en déduire une étape ou une dépendance.

## 11. Procédure de test

```bash
npm test                                   # dont tests/{unit,integration,frontend}/validation*
npm run dev                                # dans un autre terminal, port 3000
node tests/e2e/explorer.e2e.mjs            # parcours complet, Chromium + vrai Lean
node tests/e2e/widgets.e2e.mjs             # widgets Lean dans l'espace de travail
npm run build                              # puis, port 3000 libre :
node tests/e2e/explorerResilience.e2e.mjs  # erreurs, mort de Lean, mort du bridge
node tests/e2e/explorerAi.e2e.mjs          # explications par l'IA, OpenRouter remplacé localement
```

`CHROMIUM_BIN` choisit le navigateur ; `E2E_SCREENSHOTS=<dossier>` enregistre des captures.

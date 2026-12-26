# Phase 6 — Proof Analytics & Visual Cockpit

Rapport de la phase 6 de Lean Visual Lab (version de travail : 0.3.0 + modifications non commitées).

## 1. Résumé

La page **Explorateur** (« Exploration du projet ») propose désormais deux présentations, choisies par un
sélecteur placé sous le sous-titre :

- **Cockpit** : une vue graphique de synthèse de la déclaration choisie ;
- **Cartes détaillées** : les cartes existantes (projet, fichier, élément), inchangées.

Le choix est mémorisé (`lvl.explorer.presentation`). Par défaut, la page s'ouvre sur les cartes détaillées,
comme avant : rien ne change pour qui ne choisit pas le cockpit.

Le cockpit ne crée **aucune nouvelle source de données**. Il lit les réponses de Lean déjà reçues par
l'application : le flux de validation (`ValidationFlow`), l'analyse des dépendances, la carte du projet et
la carte du fichier. Il ne refait ni la Validation Flow Map, ni le Proof Tree, ni la Proof Timeline : il y
renvoie par des liens.

Règles respectées :

- aucune donnée fictive, statistique inventée, progression simulée ou pourcentage décoratif ;
- le **vert** est réservé à une confirmation par Lean ou par son noyau ;
- la couleur n'est jamais le seul indice : chaque état a aussi une icône, un libellé et un attribut `data-state` ;
- quand une donnée manque, le cockpit affiche « Non observable », « non analysé » ou « Donnée indisponible »
  avec un tiret, jamais un zéro.

## 2. Audit des données réelles (préalable)

| Donnée                                                                                     | Source                                                                                         | Disponible quand                                        | Limite                                                                                                            |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 7 étapes (lecture, analyse syntaxique, résolution, élaboration, terme, noyau, diagnostics) | `ValidationFlow.stages`                                                                        | après chaque réponse de Lean                            | « terme » et « noyau » restent _en attente_ tant que l'analyse n'a pas été lancée                                 |
| Objectifs avant / après chaque tactique                                                    | nœuds `step` (`goalsBefore`, `goalsAfter`), issus de `interactiveGoals` aux deux bornes        | toujours, si Lean renvoie les buts                      | aucun horodatage : l'ordre est celui du texte                                                                     |
| Devenir des objectifs                                                                      | nœuds `goal` (`lifecycle`, `isInitial`), arêtes `produces`                                     | toujours                                                | « non observé » si Lean ne dit rien                                                                               |
| Résultat et effet de chaque tactique                                                       | nœuds `step` (`status`, `effect`)                                                              | toujours                                                | ce sont des comptes, pas une mesure de difficulté                                                                 |
| Dépendances directes                                                                       | nœuds `dependency:<nom>` (`constantKind`, `moduleName`, `inStatement`, `inProof`, `usesSorry`) | après « Analyser les dépendances »                      | Lean ne donne **pas** les dépendances transitives                                                                 |
| Axiomes atteints (transitifs)                                                              | nœud `validation` (`axioms`)                                                                   | après l'analyse                                         | seule information transitive disponible                                                                           |
| Fichiers du projet                                                                         | carte du projet (`files-shown`)                                                                | lue automatiquement                                     | —                                                                                                                 |
| Déclarations, statuts par théorème                                                         | carte du fichier                                                                               | après « Analyser le fichier » (chargement à la demande) | sinon « non analysé »                                                                                             |
| Chronologie                                                                                | **aucune source Lean**                                                                         | —                                                       | Lean ne garde pas d'historique horodaté de l'exécution : la chronologie est un **journal tenu par l'application** |

Conséquence directe : les graphiques qui auraient demandé un historique d'exécution (durée de chaque
tactique, progression en temps réel tactique par tactique) **n'ont pas été construits**. Ils seraient
inventés.

## 3. Fonctionnalités

### A. Vue synthétique (`SummaryPanel`)

Trois colonnes, avec chacune sa **portée** explicite : _Projet_, _Fichier_, _Déclaration_. Une phrase
rappelle que les chiffres ne s'additionnent pas.

Indicateurs :

- Projet : fichiers Lean ;
- Fichier : déclarations, théorèmes, acceptés par Lean, avec erreurs, avec réserves, non confirmés, « sorry » ou axiomes ;
- Déclaration : dépendances.

Chaque indicateur a un état : `available`, `stale`, `not-analysed` ou `unavailable`. Hors de `available`,
la valeur est remplacée par « — » et le libellé de l'état. Chaque indicateur est un bouton qui déplie la
liste de ses éléments ; chaque élément ouvre la carte ou le code correspondant. Des boutons d'action
(« Lire le projet », « Analyser le fichier », « Analyser les dépendances ») permettent de produire les
données manquantes.

### B. Pipeline de validation (`PipelineChart`) et verdict (`VerdictCard`)

- 7 étapes : les 6 étapes du flux (les diagnostics sont exclus, car ils ne sont pas une étape) et une étape
  « Dépendances ».
- 8 états : en attente, en cours, confirmée, échec, interrompue, non applicable, non observable, résultat incomplet.
- À l'horizontale sur ordinateur (`lg`), à la verticale sur tablette et sur mobile.
- Le noyau porte un anneau et un badge « Validation finale ».
- Les connecteurs sont pleins et verts seulement quand l'étape précédente est confirmée ; sinon ils sont en pointillés.
- Une phrase lue par les lecteurs d'écran (`aria-live`) dit où en est le traitement : « Le traitement en est à : … ».
  Après un échec, elle dit « Bloqué à : … ».
  Si Lean signale une erreur sans dire de quelle étape elle vient, la phrase le dit.
- Un clic sur une étape ouvre son détail : raison, aide, messages de Lean, « Voir dans le code ».
- Les boutons « Analyser les dépendances » et « Arrêter » sont dans l'en-tête.

Le **verdict** prend une valeur parmi :

- Validé par le noyau ;
- Accepté, noyau non confirmé ;
- Avec réserves ;
- Erreur ;
- En cours ;
- Périmé ;
- En-tête en échec ;
- Pas une preuve ;
- Inconnu.

Le vert n'apparaît que si le nœud de validation est validé **et** que l'étape noyau est confirmée.

### C. Évolution des objectifs (`GoalChart`)

- Des barres appariées par tactique, dans l'ordre du texte :
  - _avant_ en gris ;
  - _après_ en bleu, en rouge en cas d'erreur, en ambre en cas d'avertissement. Jamais en vert : fermer un but n'est pas une validation.
- Un chevron marque une division de la preuve.
- Une courbe en pointillés relie les objectifs restant après chaque tactique.
- Les étapes sans données sont marquées « ? ».
- Une mention rappelle que la courbe suit le texte, pas l'horloge.
- Chaque colonne est focalisable au clavier. Son détail propose « Voir dans la carte » et « Ouvrir dans l'atelier » (Proof Tree et Proof Timeline existants).
- Une barre empilée montre le devenir des objectifs (fermés, remplacés, ouverts, admis, abandonnés).
- Un tableau masqué (`sr-only`) donne les mêmes chiffres aux lecteurs d'écran.
- Les preuves par terme, ou sans tactique, affichent une explication au lieu d'un graphique vide.

### D. Répartition des tactiques (`TacticChart`)

- Des barres horizontales par mot-clé, avec des segments réussie, admise et échouée. Leur libellé accessible donne les comptes, par exemple « exact : 2, 1 échouée ».
- Des pastilles par résultat ; des comptes par effet sur les objectifs.

### E. Cartographie des dépendances (`DependencyChart`)

- Un graphe radial : la déclaration au centre, les constantes directes autour.
  - Une deuxième couronne apparaît au-delà d'un certain nombre de constantes ; 96 points au plus.
  - Les noms s'affichent à côté des points quand il y en a 16 ou moins ; au-delà, le graphe est découpé en secteurs par module.
- Les codes visuels :
  - trait plein : la constante est utilisée dans la preuve ;
  - pointillé : elle n'apparaît que dans l'énoncé ;
  - carré : la constante est du fichier ;
  - anneau ambre en pointillé : elle repose sur « sorry ».
- Des tuiles de chiffres (directes, du fichier, reposent sur « sorry », « sorry » non déterminé) et des barres par module.
- Les axiomes atteints, avec une note : Lean ne donne pas la liste transitive.
- Le détail d'une constante propose « Voir dans la carte », « Voir dans le code » et, pour une constante du fichier, « Ouvrir la déclaration ».
- Avant l'analyse : un état « non analysé » avec un bouton « Analyser ».

### F. Chronologie (`EventTimeline` + `useAnalysisJournal`)

- Un axe temporel (positions en pourcentage du temps écoulé) et une liste d'événements, avec l'heure, l'écart depuis le début, la version du document et le détail.
- Deux origines, **séparées visuellement et par leur libellé** :
  - **observé** (point plein) : un événement vu par l'application.
    - texte envoyé ;
    - élaboration ;
    - réponse reçue ;
    - analyse lancée, terminée, en échec ou arrêtée.
  - **reconstruit depuis la réponse finale** (losange en pointillés) : un événement lu dans la réponse de Lean.
    - erreurs signalées ;
    - réponse du noyau.

    Lean ne date pas ces événements. La réponse du noyau prend l'heure à laquelle la réponse qui la porte a été reçue ; sans cette heure, elle reste non datée et se place en fin de liste.
- Le journal est tenu par déclaration et limité à 200 événements ; les doublons consécutifs sont ignorés.
- Un événement lié à un nœud ou à une étape est cliquable.

### Interactions et synchronisation

Le cockpit et les cartes partagent la même sélection.

- « Voir dans la carte » bascule vers les cartes détaillées, au niveau élément, avec le nœud sélectionné dans l'inspecteur, et fait défiler la page jusqu'à la carte.
- « Ouvrir dans l'atelier » ouvre l'Espace de travail à la plage de la tactique.
- « Voir dans le code » ouvre l'éditeur à la position du message.
- « Ouvrir la déclaration » choisit la déclaration locale dans l'Explorateur, sans quitter le cockpit.

### Temps réel

Le cockpit est recalculé à chaque réponse de Lean (`useMemo` sur le flux, les cartes et le journal). Pendant
l'élaboration, le verdict passe à « En cours ». Pendant l'analyse, les étapes concernées passent à « en
cours », puis à leur état réel. Si le texte change, la vue passe à « Périmé » avec un bandeau, et aucun
statut n'y est confirmé. **Ce n'est pas une animation simulée** : chaque changement correspond à une réponse
reçue.

## 4. Composants réutilisés

- Les modèles et hooks existants : `ValidationFlow`, `stagesUnderAnalysis`, `attachAnalysis`,
  `useValidationFlow`, `useFlowDependencies`, `useProjectGraph`, les cibles `GraphTarget`.
- Les textes existants : `t.flow.stages.labels/help/reasons`, `t.flow.reasons`, `t.flow.lifecycles`,
  `t.flow.effects`, `t.flow.constantKinds`, `t.flow.usages`, `t.flow.statuses`, `t.flow.kinds`.
- La navigation existante : la sélection des cartes (`mapViews`) et `onOpenWorkbench(range)` vers le Proof
  Tree et la Proof Timeline de l'atelier, `onOpenTarget`.
- Les conventions visuelles existantes : Tailwind 4, les icônes `lucide-react`, les classes du mode sombre.

## 5. Fichiers

### Créés

| Fichier                                      | Rôle                                                                                                                                                                                                           |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/proof-model/src/proofAnalytics.ts` | Fonctions pures : `buildPipeline`, `stageState`, `pipelineFocus`, `verdictOf`, `goalEvolution`, `tacticStatistics`, `dependencyOverview`, `projectSummary`, `appendEvent`, `reconstructedEvents`, `chronology` |
| `packages/i18n/src/cockpitTranslations.ts`   | Dictionnaire FR / EN du cockpit                                                                                                                                                                                |
| `packages/visualizations/src/ProofCockpit/`  | `styles.ts`, `PipelineChart.tsx`, `VerdictCard.tsx`, `GoalChart.tsx`, `TacticChart.tsx`, `DependencyChart.tsx`, `EventTimeline.tsx`, `SummaryPanel.tsx`, `index.ts`                                            |
| `apps/web/src/components/ProofCockpit.tsx`   | Conteneur : calcule les modèles, assemble les sections et la navigation                                                                                                                                        |
| `apps/web/src/useAnalysisJournal.ts`         | Journal des événements observés, par déclaration                                                                                                                                                               |
| `tests/unit/proofAnalytics.test.ts`          | 17 tests des modèles                                                                                                                                                                                           |
| `tests/frontend/proofCockpit.test.tsx`       | 10 tests de rendu et d'interaction                                                                                                                                                                             |
| `docs/reports/phase6/*.jpg`                  | Captures avant / après                                                                                                                                                                                         |

### Modifiés

| Fichier                                                                     | Modification                                                                         |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `apps/web/src/components/ExplorerView.tsx`                                  | Sélecteur Cockpit / Cartes détaillées ; rendu du cockpit ; `showInMap`               |
| `apps/web/src/App.tsx`                                                      | Présentation mémorisée ; cartes chargées pour le cockpit ; journal ; nouvelles props |
| `packages/i18n/src/translations.ts`, `index.ts`                             | Branchement du dictionnaire `cockpit`                                                |
| `packages/proof-model/src/index.ts`, `packages/visualizations/src/index.ts` | Exports                                                                              |
| `tests/frontend/validationExplorer.test.tsx`                                | Test : le cockpit est proposé, mémorisé, et ramène à la carte                        |

Au total : 7 fichiers modifiés (+198 / −15 lignes) et environ 4 700 lignes nouvelles, tests compris.

## 6. Dépendances

**Aucune dépendance ajoutée.** Tous les graphiques sont en SVG et en HTML écrits à la main. Aucun téléchargement, aucune nouvelle chaîne Lean.

## 7. Tests et résultats

| Vérification                                          | Résultat                              |
| ----------------------------------------------------- | ------------------------------------- |
| `npm run lint` (tsc)                                  | OK                                    |
| `npm run format:check`                                | OK                                    |
| `vitest run tests/unit tests/frontend tests/security` | **46 fichiers, 457 tests réussis**    |
| `npm run build`                                       | OK                                    |
| Tests d'intégration (pont Lean)                       | Non relancés : le pont n'a pas changé |

Ce que les tests couvrent :

- **Données** : le pipeline (états, interruption, analyse arrêtée, étape dépendances) ; un verdict vert seulement avec un noyau confirmé ; les objectifs (divisions, pic, étapes non observées, preuves par terme) ; les tactiques ; les dépendances ; la synthèse (portées, états non analysés) ; le journal (doublons, limite) ; la chronologie (tri, événements non datés, réponse du noyau datée à la réception).
- **Graphiques et rendu** : le cockpit complet ; le noyau vert après l'analyse ; l'état interrompu ; l'erreur et sa chronologie ; les états vides et en-tête en échec ; l'état périmé ; la traduction anglaise.
- **Synchronisation** : la navigation du cockpit vers la carte et vers le code ; les actions de chargement ; le hook du journal ; la présentation mémorisée.
- **Non-régression** : la suite existante de l'Explorateur, de la carte et de l'atelier passe sans changement.

## 8. Validation visuelle réelle

Elle a été faite dans Chromium, sur le projet `lean/examples/phase0-demo` avec un vrai Lean 4.14.0, servi par une copie du serveur sur le port 3100. Aucun fichier du projet n'a été enregistré.

La capture « avant » vient du commit `27551ea`, servi temporairement sur le port 3101. Les copies de travail temporaires ont été supprimées.

| Capture                                                  | Cas                                                                                                                                                                          |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `phase6/avant-bureau-clair.jpg`                          | **Avant** : Explorateur 0.3.0, `or_comm_and_demo`, dépendances analysées                                                                                                     |
| `phase6/apres-bureau-clair-avant-analyse.jpg`            | Après : bureau, clair — accepté, noyau en attente (« Accepté, noyau non confirmé », en bleu)                                                                                 |
| `phase6/apres-bureau-clair-analyse-en-cours.jpg`         | **Analyse en cours** : terme, noyau et dépendances « en cours », bouton Arrêter                                                                                              |
| `phase6/apres-bureau-clair-valide.jpg`                   | **Théorème validé** : toutes les étapes confirmées, « Validé par le noyau » en vert                                                                                          |
| `phase6/apres-bureau-clair-objectifs-tactiques.jpg`      | Évolution des objectifs (9 tactiques, 3 divisions) et répartition des tactiques                                                                                              |
| `phase6/apres-bureau-clair-dependances-chronologie.jpg`  | 8 dépendances `Init.Prelude`, aucun axiome ; chronologie observée et reconstruite                                                                                            |
| `phase6/apres-bureau-sombre-erreur.jpg`                  | **Théorème en erreur**, thème sombre : `intentional_unsolved_goal` ; élaboration et terme en échec, noyau en résultat incomplet, message `unsolved goals`, `sorryAx` signalé |
| `phase6/apres-bureau-sombre-en-synthese-partielle.jpg`   | **Données partielles**, anglais : chiffres de la carte du fichier « — not analysed », bouton « Analyse the file »                                                            |
| `phase6/apres-tablette-clair-lean-deconnecte.jpg`        | Tablette (768) : Lean déconnecté — bandeau périmé et état vide, aucun statut confirmé                                                                                        |
| `phase6/apres-tablette-clair-valide.jpg`                 | Tablette : verdict pleine largeur, pipeline vertical                                                                                                                         |
| `phase6/apres-mobile-sombre-en-verdict-pipeline.jpg`     | Mobile (375), sombre, anglais : verdict et pipeline vertical                                                                                                                 |
| `phase6/apres-mobile-sombre-en-objectifs.jpg`            | Mobile : graphique des objectifs lisible, cadre qui défile                                                                                                                   |
| `phase6/apres-mobile-sombre-en-dependances.jpg`          | Mobile : graphe radial et tuiles                                                                                                                                             |
| `phase6/apres-mobile-sombre-en-chronologie-synthese.jpg` | Mobile : chronologie et début de la synthèse                                                                                                                                 |

Le cas « **plusieurs théorèmes** » est couvert :

- la synthèse compte 4 théorèmes sur 4 dans `ProgressiveExamples.lean` ;
- trois déclarations ont été parcourues dans le cockpit : `arith_reorder_demo`, `or_comm_and_demo` et `intentional_unsolved_goal`.

### Défauts trouvés et corrigés pendant la validation

1. Le graphique des objectifs était trop étroit avec peu de tactiques : les colonnes s'étirent désormais.
2. Les barres « après » étaient vertes, ce qui pouvait passer pour une validation : elles sont maintenant bleues.
3. Les objectifs fermés étaient verts : ils sont maintenant indigo.
4. Les points de dépendance n'avaient pas de nom : les noms sont affichés à côté.
5. Le libellé central du graphe des dépendances était coupé.
6. L'axe de la chronologie était déformé en SVG : il est maintenant en HTML.
7. Après « Voir dans la carte », la page restait en bas : elle défile maintenant jusqu'à la carte.
8. Sur le théorème en erreur, la phrase disait « Le traitement en est à : Élaboration (échec) » : elle dit maintenant « Bloqué à : … ».
9. La réponse du noyau était datée de la capture du flux : elle est maintenant datée à la réception de la réponse qui la porte, ou laissée non datée.
10. Sur mobile, les cartes débordaient de 4 px à cause du nom long de la déclaration : les colonnes de la grille sont maintenant bornées (`minmax(0,1fr)`).
11. Sur mobile, les étiquettes du graphique des objectifs étaient réduites à environ 6 px : le graphique garde au moins 75 % de sa taille et son cadre défile.

## 9. Limites d'observabilité

- **Pas d'historique d'exécution** : Lean ne date ni les tactiques ni le verdict du noyau. La courbe des objectifs suit l'ordre du texte. La chronologie est un journal de l'application, pas une trace de Lean.
- **Pas de dépendances transitives** : seuls les axiomes atteints et la présence de « sorry » sont transitifs.
- **Le noyau n'est connu qu'après l'analyse** : avant, le verdict reste « Accepté, noyau non confirmé » et n'est jamais vert.
- **Les chiffres du fichier** demandent la carte du fichier (« Analyser le fichier ») ; avant, ils restent « non analysé ».
- **La résolution des noms** est « non observable » quand Lean n'en dit rien de distinct.
- Le journal vit dans la mémoire de la page : il est perdu au rechargement.

## 10. Reporté

- La phrase pour une erreur que Lean ne situe dans aucune étape est couverte par le code, mais n'a pas été observée en vrai : `ControlledErrors.lean` donne des erreurs situées.
- Le journal n'est pas conservé entre les sessions (il faudrait décider où le stocker).
- Le cockpit à l'échelle du projet (agrégat de toutes les déclarations) demanderait d'analyser chaque fichier, ce qui coûte cher avec Mathlib. Il n'a pas été fait.
- Pas d'export du cockpit (PNG ou SVG) ; les cartes détaillées gardent le leur.
- README, CHANGELOG et CONTEXT ne sont pas mis à jour ; le paquet `.deb` n'est pas reconstruit.
- Rien n'est commité ni poussé.

## 11. Tableau final

| Exigence                   | État                                             | Fichiers                                                             | Données utilisées                                                            | Tests                                                                               |
| -------------------------- | ------------------------------------------------ | -------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Vue synthétique            | Fait                                             | `SummaryPanel.tsx`, `projectSummary`                                 | carte du projet, carte du fichier, flux                                      | unit « summary » ; front « load actions », « empty »                                |
| Pipeline                   | Fait (8 états, horizontal / vertical)            | `PipelineChart.tsx`, `VerdictCard.tsx`, `buildPipeline`, `verdictOf` | `ValidationFlow.stages`, nœud de validation, phase des dépendances           | unit « pipeline », « verdict » ; front « kernel green », « interrupted », « error » |
| Évolution des objectifs    | Fait (ordre du texte, sans horloge)              | `GoalChart.tsx`, `goalEvolution`                                     | nœuds `step` (`goalsBefore` / `goalsAfter`), nœuds `goal`, arêtes `produces` | unit « goals » ; front « cockpit rendering »                                        |
| Statistiques des tactiques | Fait                                             | `TacticChart.tsx`, `tacticStatistics`                                | nœuds `step` (`status`, `effect`)                                            | unit « tactics » ; front (libellé accessible)                                       |
| Dépendances graphiques     | Fait (directes et axiomes ; pas de transitif)    | `DependencyChart.tsx`, `dependencyOverview`                          | nœuds `dependency:*`, `flow.dependencies`, axiomes                           | unit « dependencies » ; front « navigation »                                        |
| Chronologie                | Fait (observé et reconstruit séparés)            | `EventTimeline.tsx`, `useAnalysisJournal.ts`, `chronology`           | journal de l'application, diagnostics, verdict du noyau                      | unit « chronology » ; front « journal hook », « error and chronology »              |
| Interactions               | Fait                                             | `ProofCockpit.tsx`, `ExplorerView.tsx`                               | `GraphTarget`, sélection `mapViews`, plages                                  | front « navigation », validationExplorer « leads back to the detailed map »         |
| Temps réel                 | Fait (à chaque réponse de Lean, sans simulation) | `ProofCockpit.tsx`, `App.tsx`                                        | phases du flux et de l'analyse                                               | front « stale », « kernel green after the analysis » ; vérifié en vrai              |
| Responsive                 | Fait (1440, 768, 375)                            | tous les composants du cockpit                                       | —                                                                            | validation visuelle (captures)                                                      |
| Thèmes                     | Fait (clair / sombre), FR / EN                   | `styles.ts`, `cockpitTranslations.ts`                                | —                                                                            | front « EN translation » ; validation visuelle                                      |

## 12. Évaluation de la qualité graphique

| Critère                      | Note | Commentaire                                                                                                                                                    |
| ---------------------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Honnêteté des données        | 5/5  | Chaque chiffre vient d'une réponse de Lean ; les manques sont dits ; le vert est réservé au noyau                                                              |
| Lisibilité                   | 4/5  | Hiérarchie claire (verdict, puis pipeline, puis détail). Le graphe radial devient dense au-delà de 16 constantes (secteurs sans noms)                          |
| Accessibilité                | 4/5  | Icônes et libellés en plus des couleurs, `aria-pressed`, `aria-live`, tableau `sr-only`, navigation au clavier. Pas encore audité avec un vrai lecteur d'écran |
| Responsive                   | 4/5  | Rien ne déborde à 375 px ; le graphique des objectifs défile horizontalement sur mobile au lieu de se tasser                                                   |
| Cohérence avec l'application | 5/5  | Mêmes composants, mêmes textes, même navigation que les cartes ; aucune bibliothèque ajoutée                                                                   |
| Thèmes                       | 4/5  | Clair et sombre vérifiés ; les contrastes des pastilles ambre en mode sombre mériteraient une mesure outillée                                                  |

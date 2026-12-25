# Validation Flow Map — Phase 5.1 : corrections scientifiques restantes et finition visuelle

> [!IMPORTANT]
> **État : phase en cours, non terminée.** Ce rapport décrit ce qui a réellement été fait le 25 décembre 2026, en quatre passes. Première passe : les priorités P0 (noyau et environnement Lake). Seconde passe : les priorités P1 sur l'analyse Lean (`mutual`, couverture, cas particuliers de Lean 4). Troisième passe : performances, invalidation des cartes et fichiers modifiés hors de l'application (section 6 du cahier des charges, voir 3.8 et 9). Quatrième passe : accessibilité de la minimap (section 7, voir 3.9). Les plateformes et la finition visuelle **ne sont pas faites** : la section 4 donne la liste, avec la raison. Aucun résultat ci-dessous n'est annoncé sans avoir été exécuté.

## 1. État initial constaté

La seconde vérification (la « sonde », `services/lean-bridge/src/dependencyProbe.ts`) élabore à nouveau le texte dans un processus `lake env lean --run` distinct du serveur Lean. Elle lit les constantes, les axiomes et la réponse du noyau. Pour le noyau, elle redonne au noyau les constantes **du fichier** (`Lean.Replay`) par-dessus les modules importés.

Trois points de l'audit ont été vérifiés dans le code :

| Point                | Constat dans le code                                                                                                                                                                                                                                                                          |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Constantes importées | `kernelVerdict` écarte toute constante importée (`!isImported env u`). Une constante d'un autre module du projet, compilé avec `debug.skipKernelTC`, n'est donc jamais revue par le noyau.                                                                                                    |
| Options Lake         | La sonde construit son état avec des options vides (`Command.mkState base {} {}`). Le serveur Lean, lui, applique les `leanOptions` du lakefile (lues par `lake setup-file`). Un commentaire de `bridgeService.ts` le reconnaissait : « The second run ignores the options of the lakefile ». |
| Version de Lean      | La version de la sonde n'était comparée à rien.                                                                                                                                                                                                                                               |

## 2. Défauts réellement reproduits

Tous les essais ont eu lieu dans un projet temporaire du dossier de travail de l'agent, jamais dans `mathlib-demo`.

1. **Faux verdict positif sur une preuve de `False`.** Le module `P/Low.lean` ajoute, avec `set_option debug.skipKernelTC true in run_cmd … addDecl`, un théorème `bad : False` dont la preuve est `True.intro`. `lake build` réussit. `P/Top.lean` contient `import P.Low` et `theorem uses : False := bad`. `lake env lean P/Top.lean` ne signale aucune erreur.
   - Avant correction, la sonde répondait pour `uses` : `{"kernel":{"verdict":"accepted"},"axioms":[]}`. L'application aurait affiché « Validé », noyau confirmé, sans axiome.
   - Reproduit avec Lean 4.14.0 et 4.37.0-rc2.
2. **Options Lake ignorées.** Avec `leanOptions = { autoImplicit = false }` dans le lakefile, `theorem implicitName (h : x = x) : True := trivial` est une erreur pour le serveur, mais pas pour la sonde. L'analyse échouait avec `DEPENDENCIES_MISMATCH` (« A second elaboration of the file did not give the same errors as the Lean server »). Pour le vérifier, la lecture des options a été désactivée temporairement et le test d'intégration a échoué avec ce message.
3. **Constante refusée sans place dans le texte.** Dans `P/Low.lean`, la carte du fichier ne disait rien de `bad` : il a été ajouté par une commande, n'a pas de position, et rien dans le fichier ne l'utilise.

## 3. Défauts corrigés

### 3.1 `debug.skipKernelTC` et constantes importées

- **Revérification des constantes importées du projet** (`dependencyProbe.ts`, `importedVerdict`).
  - Un module « du projet » est un module dont le `.olean` se trouve dans le dossier de compilation Lake du projet (`.lake/build`), et non dans celui d'un paquet (`.lake/packages/…`) ni dans la chaîne d'outils.
  - Ses théorèmes, définitions, constantes opaques et axiomes sont redonnés au noyau sous forme de **copie** (`addDeclCore`, comme `confirmRefusal` le faisait déjà pour les refus), transitivement, une fois par analyse, avec un budget de 20 s.
  - Un refus du noyau devient le verdict de la déclaration : `kernel-refused-dependency`, avec le nom de la constante et le message exact du noyau.
  - Un dépassement de budget ou une erreur qui n'est pas une erreur de typage donne « inconnu », jamais « accepté ».
- **Ce qui n'est pas revérifié est dit.** La sonde rend un `kernelScope` : constantes du projet revérifiées, constantes du projet non revérifiables (types inductifs, constructeurs, récurseurs, déclarations `unsafe` ou `partial`), constantes indécises, et nombre de constantes de bibliothèques. La carte affiche les limites correspondantes :
  - `kernel-libraries-trusted` : les constantes de Lean, Mathlib et des autres bibliothèques sont reprises de leurs fichiers compilés, sans nouvelle vérification ;
  - `kernel-imports-unchecked` : certaines constantes importées du projet n'ont pas pu être revérifiées ;
  - `kernel-project-modules-unknown` : le dossier de compilation Lake est introuvable.
- **Contrôle indécis là où il peut avoir été désactivé.** Si le texte mentionne `skipKernelTC`, ou si le lakefile met `debug.skipKernelTC` à vrai, et que le noyau n'a pas pu conclure, la déclaration passe de « Validé » à « Non vérifié » (`kernel-bypass-undecided`). Cela vaut dans la carte de la déclaration et dans la carte du fichier.
- **Refus sans position.** La carte du fichier revérifie aussi les constantes qui n'ont pas de place dans le texte (budget commun, 20 au plus). Un refus ajoute la limite `kernel-refused-unlocated` et une ligne dans les journaux techniques avec le nom de la constante.

### 3.4 Environnement Lake (section 4 du cahier des charges)

- **Options appliquées.** Avant chaque analyse d'un fichier, le bridge lance `lake setup-file <fichier>`, comme le serveur Lean le fait à l'ouverture. Il en lit les options (`setupOptions` avant Lake 5, `options` depuis, les deux formats ont été vus en vrai) et les passe à la sonde. La sonde les applique à l'en-tête, aux commandes et au contexte. La liste est passée en tableau JSON, que Lean 4.14 et 4.37 lisent de la même façon.
- **Comparaison des environnements** (`packages/proof-model/src/analysisEnvironment.ts`, `describeEnvironment`, pur). Trois résultats possibles :
  - « équivalent » : même version de Lean que la session, toutes les options Lake appliquées ;
  - « différent » : autre version, ou option non appliquée ;
  - « inconnu » : options ou version illisibles.
- **Conséquence.** Hors environnement équivalent, une acceptation du noyau n'est jamais présentée comme confirmée : elle devient « indécise », et la carte affiche `environment-not-equivalent` ou `environment-unknown`. Un refus du noyau reste affiché, car ce terme échoue réellement pour ce Lean.
- **Coût mesuré.** `lake setup-file` prend 137 à 146 ms sur un petit projet déjà compilé, sur 3 essais.

### 3.2 et 3.3 Statuts, axiomes et `sorry` : vérifiés, déjà couverts

Le code et les tests existants ont été relus. Aucun nouveau défaut n'a été reproduit :

- annulation (`ANALYSIS_CANCELLED`) et délai dépassé (`ANALYSIS_TIMEOUT`) : l'analyse lève une erreur et ne produit aucun verdict. Tests d'intégration « stops an aborted analysis » et « stops an analysis that exceeds the time limit » ;
- réponse illisible de la sonde : rejetée, jamais lue comme « aucun axiome » (tests unitaires `parseProbeResult`) ;
- élaboration non terminée : `ELABORATION_PENDING`, pas de verdict ;
- `sorry` importé, axiome importé, erreur antérieure, `sorry` dont l'origine n'est pas établie dans le budget (`sorry-origin-unknown`) : déjà couverts.

### 3.5 Blocs `mutual` (seconde passe)

- **Reproduit** (Lean 4.14.0, carte d'un fichier contenant `mutual def ev … od n` / `def od … ev n` et `mutual inductive Tree … Forest`).
  - Les relations `Tree ↔ Forest` apparaissaient.
  - Aucune relation entre `ev` et `od` n'apparaissait : après compilation, leurs termes passent par un point fixe auxiliaire et ne se nomment plus l'un l'autre.
- **Corrigé.**
  - La sonde lit, pour chaque commande, les arbres d'information de l'élaborateur. Ce sont les données qu'utilise « Aller à la définition ».
  - Un appel à un autre membre du bloc y est une variable locale du bloc. Lean 4.37 la ramène au nom complet (`auxDeclToFullName`). Lean 4.14 ne donne que le nom court, que la sonde retrouve parmi les constantes du même fichier.
  - Chaque constante rend ses `sourceCalls` : les membres de la même commande que son source nomme et que son terme compilé ne contient pas.
  - La carte du fichier les dessine avec une relation distincte, « appelle dans le source (bloc mutual) » (`called-in-source`, règle `reference-in-source`). Elle n'est jamais confondue avec un usage dans l'énoncé ou dans la preuve, et elle n'est pas ajoutée quand le terme montre déjà l'usage.
  - Le texte de la limite `declarations-outside-outline` disait que ces appels n'apparaissaient pas ; il a été corrigé.
- Vérifié avec Lean 4.14.0 et 4.37.0-rc2 : `ev → od` et `od → ev`.

### 3.6 Ce que couvre chaque carte (seconde passe)

Chaque carte porte une liste `coverage`, affichée dans le panneau inspecteur sous le titre « Ce que couvre cette carte », au-dessus des limites. Elle ne contient que des comptes faits sur les données reçues :

- **carte du projet** : fichiers affichés sur fichiers trouvés, fichiers illisibles, fichiers dont Lean ne lit pas l'en-tête ;
- **carte d'un fichier** : déclarations affichées sur déclarations trouvées, déclarations sans constante dans l'environnement de Lean (donc non analysées), et réponses du noyau (acceptées, refusées, indécises, sur le nombre de constantes). Hors environnement équivalent, aucune n'est comptée comme acceptée ;
- **carte d'une déclaration** : constantes utilisées affichées sur trouvées, constantes dont l'absence de `sorry` n'a pas pu être établie.

Un compte nul est masqué, sauf s'il est rapporté à un total (« 0 sur 4 » reste affiché).

### 3.7 Cas particuliers de Lean 4 (seconde passe)

Chaque cas a été lancé avec le vrai Lean 4.14.0 dans une copie temporaire de `phase0-demo` :

| Cas                                         | Ce que montre la carte                                                                                             | Jugement                                                                           |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| `case left => exact hp`                     | Étapes `constructor`, `exact hp`, `exact hq` ; `case` est une structure, ses étapes internes portent les relations | Correct, déjà existant                                                             |
| `repeat (first \| exact hp \| constructor)` | Une seule étape : Lean fusionne les états de chaque passage                                                        | **Défaut** : la carte ne le disait pas. Corrigé par la limite `iterations-merged`. |
| `native_decide`                             | Avertissement « axiomes non standard » (`Lean.ofReduceBool`), noyau non confirmé                                   | Correct, déjà existant                                                             |
| Preuve par terme                            | Aucune étape inventée, limite `term-proof`, noyau confirmé                                                         | Correct, déjà existant                                                             |
| Nom inconnu, déclarations importées         | Déjà couverts par les tests existants                                                                              | —                                                                                  |

Un premier essai de `repeat constructor` suivi de `all_goals exact hp` a donné une erreur. C'est le vrai comportement de Lean (`repeat` n'agit que sur le premier but) : la carte l'a correctement affiché en erreur.

### 3.8 Performances, invalidation et fichiers modifiés hors de l'application (troisième passe)

**Audit.** Le bridge ne garde en cache que la description de l'environnement Lean. Chaque carte est recalculée à la demande. Le frontend garde la dernière carte reçue et la marque « plus à jour » quand sa clé change :

| Carte                | Clé avant cette passe                     | Ce qui la rendait périmée            | Ce qui ne la rendait pas périmée                                          |
| -------------------- | ----------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------- |
| Déclaration          | point de synchronisation (version, texte) | toute modification du fichier ouvert | un import, le lakefile ou `lean-toolchain` modifiés sur le disque         |
| Fichier              | idem                                      | idem                                 | idem                                                                      |
| Projet               | identifiant de la session seul            | rien, sauf une nouvelle session      | une synchronisation avec Lean, un enregistrement, un fichier ajouté       |
| Fichier de l'éditeur | —                                         | —                                    | une modification sur le disque par un autre programme : rien ne le disait |

Quatre défauts, tous corrigés :

1. **Projet Mathlib : aucune acceptation du noyau** (défaut introduit par la première passe). Avec Lake 5 (Lean 4.37), `lake setup-file` sur un fichier qui importe Mathlib répond 7 740 796 octets : il liste chaque fichier compilé importé. Le bridge n'en gardait que les 2 000 derniers caractères. Le JSON devenait illisible, les options étaient déclarées « non lues », l'environnement « inconnu », et toute acceptation du noyau devenait « indécise ». Mesure avant correction, sur `MathlibDemo/Catalogue.lean` : `kernel-undecided` pour `exemple_mul_comm`. Après : `kernel-accepted`. Correction : la réponse est lue en entier, jusqu'à 128 Mo (`MAX_SETUP_BYTES`). Au-delà, les options sont déclarées non lues, ce qui ne valide rien.
2. **Import ou configuration modifiés sur le disque depuis l'ouverture du fichier.** Lean lit les imports d'un fichier quand il l'ouvre, pas après. La seconde vérification, elle, les lit au moment de l'analyse. Les deux lectures pouvaient donc porter sur des projets différents sans que rien le dise. Correction : à chaque ouverture d'un fichier par Lean, le bridge note la taille et la date de modification des sources du projet et de `lakefile.lean`, `lakefile.toml`, `lean-toolchain` et `lake-manifest.json`. À l'analyse, il compare. Un changement rend l'environnement « différent » (`project-config-changed` ou `sources-changed`), l'acceptation du noyau n'est plus confirmée, et la limite `project-changed-since-open` demande de rouvrir le fichier. Rouvrir le fichier, ou le recharger, remet l'état à zéro (test d'intégration).
3. **Carte du projet jamais périmée.** Sa clé était l'identifiant de la session. Elle lit pourtant les fichiers du disque et le texte envoyé à Lean. Constaté à la lecture du code. Correction : `projectMapRevision` (session, dernier texte synchronisé, liste et tailles des fichiers). Vérifié dans Chromium : après l'ajout de `import Phase0Demo.ProgressiveExamples` dans `Basic.lean`, synchronisé sans enregistrer, la carte s'est rechargée seule et montre la chaîne `Phase0Demo → Basic → ProgressiveExamples`.
4. **Fichier ouvert modifié par un autre programme.** L'éditeur gardait l'ancienne version sans rien dire, et c'est elle que Lean vérifiait. Correction : l'application relit le fichier quand la fenêtre revient au premier plan, puis toutes les 5 s si la page est visible. Si le texte du disque diffère de celui lu ou enregistré, un bandeau rouge le dit, avec « Recharger depuis le disque » et « Garder la version de l'éditeur ». Avec des modifications non enregistrées, le bandeau prévient que recharger les perd. Vérifié dans Chromium : bandeau apparu en moins de 6 s après une modification faite en ligne de commande, rechargement correct, console sans erreur.

Non fait dans cette passe :

- **Pas de cache des résultats de la sonde.** Chaque carte relance une élaboration complète (voir 9 : deux demandes de suite prennent le même temps). Une clé sûre existe maintenant (texte, empreinte du projet, options, version de Lean), mais un cache faux validerait un résultat périmé : il n'est pas ajouté sans l'accord du mainteneur.
- Un fichier supprimé ou renommé sur le disque pendant qu'il est ouvert n'est pas signalé par le bandeau : la lecture échoue et l'application se tait. La liste des fichiers se met à jour au prochain rechargement du projet.
- Les temps de mise en page et de rendu du SVG n'ont pas été mesurés séparément.

### 3.9 Accessibilité de la minimap (quatrième passe)

État constaté : la minimap était masquée aux technologies d'assistance (`aria-hidden`) et ne répondait qu'à la souris. Le reste de la carte se pilote déjà au clavier (flèches, zoom, ajuster), donc rien n'était inaccessible. Mais la vue d'ensemble, elle, ne disait rien à qui ne la voit pas. Trois de ses couleurs étaient aussi sous le contraste de 3:1 demandé pour les éléments graphiques (WCAG 1.4.11), mesuré avec la formule de luminance relative :

| Statut         | Avant (clair / sombre)       | Contraste avant | Après                               | Contraste après |
| -------------- | ---------------------------- | --------------- | ----------------------------------- | --------------- |
| Avertissement  | amber-500 / amber-400        | 2,15 / 10,69    | amber-600 / amber-400               | 3,19 / 10,69    |
| Non vérifié    | slate-400 / slate-500        | 2,56 / 3,75     | slate-500 / slate-400               | 4,76 / 6,96     |
| Non applicable | slate-300 / slate-600, plein | 1,48 / 2,36     | contour seul, slate-500 / slate-400 | 4,76 / 6,96     |

Les contrastes sont calculés contre le blanc et contre slate-900 (`#0f172a`). Le fond réel de la minimap est blanc ou slate-900 à 95 % d'opacité, posé sur la carte : l'écart est faible, il n'a pas été mesuré à l'écran. « Non applicable » se distingue désormais de « Non vérifié » par sa forme (rectangle vide), pas par une couleur pâle.

Corrections (`FlowMiniMap.tsx`, `FlowCanvas.tsx`, textes `canvas.miniMapKeys`, `miniMapPosition`, `miniMapMatches`) :

- La minimap est un groupe nommé « Mini-carte », atteint par Tab après les nœuds de la carte. Sa description dit les touches.
- Les flèches déplacent la partie visible de 10 % de la carte, Maj + flèches de 25 %. Elles n'agissent pas en plus sur la carte autour.
- Tant qu'elle a le focus, une phrase lue par les lecteurs d'écran (`aria-live="polite"`) dit ce qui est visible : « Partie visible : 3 élément(s) sur 6, de 19 à 81 % de la largeur et de 17 à 48 % de la hauteur. », plus le nombre de résultats de recherche visibles. Elle se tait quand le focus est ailleurs, pour que les déplacements de la carte ne soient pas lus à chaque fois.
- Le dessin lui-même reste masqué aux lecteurs d'écran : les rectangles n'apportent rien de plus que cette phrase.
- Anneau de focus bleu visible.

Vérifié dans Chromium (projet de démonstration, carte de `arith_reorder_demo` agrandie quatre fois) : Tab atteint « Mini-carte » ; la flèche vers le bas fait passer la partie visible de 17 % à 27 % de la hauteur, Maj + flèche de 27 % à 52 %, exactement les pas prévus, donc la carte autour n'a pas bougé en plus ; la phrase suit. **Non vérifié** : avec un vrai lecteur d'écran (Orca, NVDA, VoiceOver), et en mode de contraste forcé de Windows.

## 4. Défauts non corrigés et justification

| Exigence                                                                | État                                                   | Raison                                                                                                                                                                                                        |
| ----------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Constantes de bibliothèques (Mathlib…) revérifiées par le noyau         | **Non fait, limite affichée**                          | Les revérifier revient à rejouer Mathlib entière, comme `lean4checker` : des heures de calcul et plusieurs Go de mémoire par analyse. La limite `kernel-libraries-trusted` le dit sur chaque carte concernée. |
| Types inductifs importés du projet                                      | **Non fait, limite affichée**                          | Une copie renommée d'un type inductif demande de renommer tout le bloc (type, constructeurs, récurseurs). C'est compté et affiché (`kernel-imports-unchecked`).                                               |
| 5.1 Relations réciproques des blocs `mutual`                            | Fait (seconde passe), voir 3.5                         | Les membres d'un bloc `mutual` n'ont toujours pas de carte détaillée : le serveur Lean ne les liste pas dans le plan du fichier (`documentSymbol`).                                                           |
| 5.2 Couverture des déclarations analysées                               | Fait pour les trois cartes, voir 3.6                   | Le nombre de déclarations Mathlib non analysées n'est pas compté : seules les bibliothèques réellement utilisées sont regroupées.                                                                             |
| 5.3 `native_decide`, `case`, `repeat`, preuves par terme, noms inconnus | Vérifié avec le vrai Lean, un défaut corrigé, voir 3.7 | —                                                                                                                                                                                                             |
| 6. Benchmarks réalistes, cache, fichiers modifiés hors de l'application | Fait en partie (troisième passe), voir 3.8 et 9        | Quatre défauts corrigés. Pas de cache des résultats de la sonde ; rendu SVG non mesuré à part ; fichier supprimé ou renommé pendant qu'il est ouvert non signalé.                                             |
| 7. Accessibilité de la minimap                                          | Fait (quatrième passe), voir 3.9                       | Pas essayé avec un vrai lecteur d'écran ni en contraste forcé.                                                                                                                                                |
| 8. Windows et macOS                                                     | Non testé                                              | Aucune machine Windows ou macOS disponible. Seul Linux (Debian 13) a été utilisé.                                                                                                                             |
| 9. Finition visuelle, captures avant/après                              | Non fait                                               | Pas commencé. Seul changement visuel : le fichier enregistré en vert, voir 5.                                                                                                                                 |

## 5. Fichiers modifiés

- `services/lean-bridge/src/dependencyProbe.ts` : revérification des constantes importées du projet, `kernelScope`, refus sans position, options Lake lues dans `LVL_PROBE_OPTIONS`, liste des options appliquées.
- `services/lean-bridge/src/dependencyAnalysis.ts` : `readLakeOptions` (`lake setup-file`), `parseLakeSetup`, `parseKernelScope`, `ProbeRun` (version et options appliquées), refus sans position, fichier d'options passé à la sonde.
- `services/lean-bridge/src/bridgeService.ts` : options lues avant l'analyse (dans le même verrou et annulables), environnement décrit et joint à l'observation, refus sans position écrits dans les journaux.
- `packages/proof-model/src/analysisEnvironment.ts` (nouveau) : `describeEnvironment`, `KernelScope`, `LakeOption`.
- `packages/proof-model/src/attachDependencies.ts`, `projectGraph.ts`, `validationFlow.ts`, `index.ts` : `trustedObservation`, `analysisLimitations`, `kernelMayBeBypassed`, nouveaux statuts et nouvelles limites.
- `packages/i18n/src/flowTranslations.ts` : textes FR/EN des 2 statuts et des 7 limites.
- Troisième passe :
  - `services/lean-bridge/src/dependencyAnalysis.ts` : réponse de `lake setup-file` lue en entier (`MAX_SETUP_BYTES`).
  - `services/lean-bridge/src/bridgeService.ts` : empreinte du projet à l'ouverture d'un fichier (`stampProject`, `stampImports`), fichiers changés depuis (`changedFiles`), transmis à `describeEnvironment`.
  - `packages/proof-model/src/analysisEnvironment.ts` : `changedSinceOpen`, différences `project-config-changed` et `sources-changed`, `PROJECT_CONFIG_FILES`.
  - `packages/proof-model/src/attachDependencies.ts`, `validationFlow.ts`, `packages/i18n/src/flowTranslations.ts` : limite `project-changed-since-open`.
  - `apps/web/src/useProjectGraph.ts` (`projectMapRevision`) et `apps/web/src/App.tsx` : clé de la carte du projet ; surveillance du fichier ouvert sur le disque.
  - `apps/web/src/components/WorkbenchView.tsx`, `packages/i18n/src/translations.ts` : bandeau « modifié sur le disque ».
- Sans lien avec la phase, à la demande du mainteneur : `apps/web/src/components/WorkbenchView.tsx` et `packages/i18n/src/translations.ts`. Le fichier ouvert s'affiche en vert avec une coche « enregistré sur le disque » quand il est enregistré, et en orange quand il ne l'est pas.

## 6. Architecture

Pas de changement d'architecture : même sonde, même processus, même SVG. Deux ajouts :

- le bridge lance `lake setup-file` avant la sonde, sous le même verrou d'analyse ;
- l'observation porte deux champs facultatifs, `environment` et `kernelScope`, absents des résultats plus anciens.

## 7. Tests ajoutés

Quatrième passe, `tests/frontend/validationExplorer.test.tsx` :

- la minimap est un groupe nommé, focalisable, décrit ; la phrase de position n'est dite qu'avec le focus ; les flèches et Maj + flèches déplacent la vue ;
- aucune couleur de la minimap sous 3:1 (le test échoue si l'ancienne couleur d'avertissement est remise, vérifié) ; « Non applicable » est dessiné vide.

Le test existant ne vérifie plus `aria-hidden`.

Troisième passe :

- `tests/unit/analysisEnvironment.test.ts` : 2 tests. L'environnement devient « différent » quand une source ou la configuration a changé. Une réponse de Lake de plus de 3 Mo est lue en entier (faux exécutable `lake` ; le test échoue si la limite de lecture est remise à 2 000 octets, vérifié).
- `tests/frontend/unsavedChanges.test.tsx` : 3 tests sur le fichier modifié hors de l'application (bandeau puis rechargement ; avertissement avec modifications non enregistrées puis « Garder la version de l'éditeur » ; silence après un enregistrement fait par l'application).
- `tests/frontend/validationExplorer.test.tsx` : 1 test de `projectMapRevision`.
- `tests/integration/validationFlow.integration.test.ts` : 1 test avec le vrai Lean 4.14. `Bypass.lean` modifié sur le disque → limite `project-changed-since-open`, noyau non confirmé ; fichier rouvert → confirmé ; `lakefile.toml` modifié → limite de nouveau.

Seconde passe :

- `tests/unit/analysisEnvironment.test.ts` : 5 tests de plus (appels `mutual` lus dans le source, aucun doublon avec un usage dans le terme, résultats des sondes plus anciennes, comptes de couverture d'un fichier). Un test a été retiré avec la limite `kernel-project-modules-unknown` : elle s'affichait pour tout projet pas encore compilé, où il n'y a rien à revérifier.
- `tests/frontend/mapCoverage.test.tsx` (2 tests) : comptes de la carte du projet et affichage dans l'inspecteur.
- `tests/integration/validationFlow.integration.test.ts` :
  - nouvelle suite « Special cases of Lean 4 » (4 tests : `case`, `repeat`, `native_decide`, preuve par terme) ;
  - le test des constructeurs vérifie maintenant `ev → od` et `od → ev`.

Première passe :

- `tests/unit/analysisEnvironment.test.ts` (16 tests) :
  - environnement équivalent, différent ou inconnu ;
  - `debug.skipKernelTC` mis par le lakefile ;
  - lecture des deux formats de `lake setup-file` et refus des réponses ambiguës ;
  - `kernelScope` ;
  - acceptation retirée hors environnement équivalent, refus conservé ;
  - « Non vérifié » quand le contrôle peut avoir été désactivé ;
  - limites de portée ;
  - carte du fichier.
- `tests/integration/validationFlow.integration.test.ts`, nouvelle suite « Kernel check of imported constants and Lake options, with the real Lean 4 » (5 tests). Elle utilise une copie de `phase0-demo`, avec `leanOptions = { autoImplicit = false }` et un module `Bypass.lean` compilé avec `debug.skipKernelTC` :
  - `viaImported : False := fake` est refusé (`kernel-refused-dependency`, constante `fake`) ;
  - `viaSound` est confirmé, avec la limite `kernel-libraries-trusted` ;
  - les options Lake sont appliquées, donc les deux élaborations donnent les mêmes erreurs ;
  - la carte du fichier marque `viaImported` en erreur ;
  - le refus sans position de `fake` est signalé dans la carte de `Bypass.lean`.
- `tests/unit/flowDependencies.test.ts` : attente mise à jour (champ `run`).
- `tests/frontend/unsavedChanges.test.tsx` : coche verte du fichier enregistré.

## 8. Tests exécutés et résultats

Quatrième passe : lint, format et build OK ; 429 tests unitaires, frontend et sécurité réussis sur 429. Tests d'intégration non relancés : ni le bridge ni la sonde n'ont changé.

Troisième passe : `npm run lint` OK, `npm run format:check` OK, `npm run build` et `npm run build:bridge` OK. `npx vitest run tests/unit tests/frontend tests/security` : 427 réussis sur 427. `npx vitest run tests/integration` : 7 fichiers, 64 réussis sur 64. L'empreinte des fichiers de `mathlib-demo` (hors `.lake`) est identique avant et après. Essai dans Chromium (serveur de test sur le port 3100, projet copié dans un dossier temporaire, serveur arrêté et copie supprimée ensuite) : fichier enregistré en vert, bandeau « modifié sur le disque », rechargement, section « Ce que couvre cette carte », carte du projet rechargée après une synchronisation.

Seconde passe : `npm run lint` OK, `npm run format:check` OK. `npx vitest run tests/unit tests/frontend tests/security` : 421 réussis sur 421. `npx vitest run tests/integration` : 7 fichiers, 63 réussis sur 63.

Première passe :

Commandes lancées le 25 décembre 2026 sur Debian 13, Lean 4.14.0 (projet `phase0-demo`) :

| Commande                                                                        | Résultat                                                        |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `npm run lint`                                                                  | OK, aucune erreur                                               |
| `npm run format:check`                                                          | OK                                                              |
| `npx vitest run tests/unit tests/frontend tests/security`                       | 416 tests réussis sur 416                                       |
| `npx vitest run tests/integration`                                              | 7 fichiers, 59 tests réussis sur 59 (dont les 5 nouveaux)       |
| Sonde lancée à la main sur le projet de reproduction, Lean 4.14.0 et 4.37.0-rc2 | `uses` refusé, avec le message du noyau, pour les deux versions |

Non exécutés : `cargo test` (rien n'a changé côté Rust), construction du paquet `.deb`, essai dans l'application de bureau, essai sur un projet Mathlib réel.

## 9. Benchmarks

Mesures du 25 décembre 2026, Debian 13, 16 fils d'exécution, 30 Gio de mémoire. Elles ont été prises au niveau du bridge (`LocalLeanBridgeService`, sans navigateur), une fois chacune, avec le vrai Lean. Le pic de mémoire additionne les processus lancés par la mesure (serveur Lean, workers, sonde, Lake), relevés toutes les 200 ms : c'est un ordre de grandeur.

| Projet (Lean)                                                                  | Ouverture + élaboration | Carte du fichier (2 essais)           | Carte du projet   | Carte d'une déclaration (2 essais) | Pic mémoire |
| ------------------------------------------------------------------------------ | ----------------------- | ------------------------------------- | ----------------- | ---------------------------------- | ----------- |
| `phase0-demo` copié, 4 fichiers (4.14)                                         | 2,94 s                  | 2,54 s / 2,56 s (4 nœuds)             | 2,26 s (4 nœuds)  | —                                  | 1,32 Gio    |
| 20 fichiers en chaîne, 30 à 60 théorèmes chacun (4.14), dernier fichier        | 4,27 s                  | 3,63 s / 3,62 s (62 nœuds, 60 arêtes) | 2,23 s (21 nœuds) | 2,72 s / 2,78 s (81 nœuds)         | 1,36 Gio    |
| 20 blocs `mutual` dans un fichier (4.14)                                       | 3,43 s                  | 2,74 s / 2,73 s (60 nœuds, 60 arêtes) | 2,24 s            | 2,63 s / 2,67 s (17 nœuds)         | 1,32 Gio    |
| `mathlib-demo`, `Catalogue.lean`, `import Mathlib` (4.37.0-rc2), lecture seule | 10,84 s                 | 6,26 s / 6,43 s (18 nœuds)            | 1,57 s (3 nœuds)  | 6,22 s / 6,17 s (20 nœuds)         | 13,45 Gio   |

`lake setup-file` seul : 137 à 146 ms sur un petit projet (première passe).

Ce que montrent ces chiffres :

- Le second essai prend le même temps que le premier : il n'y a pas de cache, chaque carte relance l'élaboration complète du fichier par la sonde (voir 3.8).
- Avec Mathlib, la sonde charge Mathlib dans son propre processus, en plus du serveur Lean : d'où les 13 Gio. Sur une machine de 16 Go, analyser un fichier Mathlib pendant que le serveur tourne peut manquer de mémoire. Ce n'est pas corrigé.
- Le projet de 20 fichiers en chaîne et les 20 blocs `mutual` ne posent pas de problème de temps. La mise en page et le rendu du SVG n'ont pas été chronométrés séparément ; ils ne sont compris dans aucun de ces chiffres.
- Aucun projet aux nombreuses branches de preuve n'a été mesuré à part.

## 10. Captures avant/après

Aucune : la finition visuelle n'a pas commencé.

## 11. Limites scientifiques restantes

- Les constantes des bibliothèques (Lean, Std, Mathlib et les autres paquets) sont crues telles qu'elles sont compilées. Un paquet compilé avec `debug.skipKernelTC` ne serait pas détecté. L'interface le dit (`kernel-libraries-trusted`).
- Les types inductifs, constructeurs et récurseurs importés du projet ne sont pas revérifiés. L'interface le dit (`kernel-imports-unchecked`).
- La détection textuelle de `skipKernelTC` ne sert qu'à **retirer** une validation, jamais à en donner une. Une option posée autrement (par une macro, par exemple) n'est pas vue par ce test. Dans ce cas, la revérification par le noyau reste la seule garantie : elle couvre toutes les constantes du fichier et les constantes copiables importées du projet.
- `maxHeartbeats` vaut 0 dans la sonde : elle peut accepter une preuve que le serveur abandonne faute de temps. Le statut affiché vient alors des diagnostics du serveur, qui signale l'erreur.

## 12. Limites de compatibilité des plateformes

Seul Linux a été testé. Windows et macOS ne sont pas validés : aucune procédure n'a encore été écrite (voir 4).

## 13. État final de la Validation Flow Map

| Exigence              | État                                                   | Fichiers concernés                                                                                | Correction réalisée                                                                                                                                               | Test                                                          |
| --------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Fiabilité du noyau    | Partiel                                                | `dependencyProbe.ts`, `attachDependencies.ts`, `projectGraph.ts`                                  | Constantes importées du projet revérifiées ; « Non vérifié » si le contrôle peut avoir été désactivé et que le noyau n'a pas conclu ; refus sans position signalé | 16 unitaires, 5 intégration : réussis                         |
| Dépendances importées | Partiel                                                | idem                                                                                              | Projet : revérifiées. Bibliothèques : limite affichée                                                                                                             | idem                                                          |
| Environnement Lake    | Implémenté                                             | `dependencyAnalysis.ts`, `bridgeService.ts`, `analysisEnvironment.ts`                             | Options `lake setup-file` appliquées, version et options comparées, acceptation retirée hors environnement équivalent                                             | réussis                                                       |
| Déclarations mutual   | Implémenté (appels), partiel (pas de carte par membre) | `dependencyProbe.ts`, `dependencyAnalysis.ts`, `projectGraph.ts`                                  | Appels réciproques lus dans les arbres d'information, relation `called-in-source`                                                                                 | unitaires et intégration (4.14) réussis, sonde 4.37 à la main |
| Complétude            | Implémenté                                             | `projectGraph.ts`, `attachDependencies.ts`, `FlowInspector.tsx`                                   | « Ce que couvre cette carte » sur les trois cartes                                                                                                                | unitaires et frontend réussis                                 |
| Couverture Lean 4     | Vérifié, un défaut corrigé                             | `buildValidationFlow.ts`                                                                          | Limite `iterations-merged` pour `repeat` et `all_goals`                                                                                                           | 4 tests d'intégration réussis                                 |
| Performances          | Partiel                                                | `dependencyAnalysis.ts`, `bridgeService.ts`, `useProjectGraph.ts`, `App.tsx`, `WorkbenchView.tsx` | Mesures réelles (9) ; réponse de Lake lue en entier ; cartes invalidées après une modification d'import, de configuration, de synchronisation ou sur le disque    | 7 tests ajoutés, réussis ; Chromium                           |
| Accessibilité         | Implémenté pour la minimap                             | `FlowMiniMap.tsx`, `FlowCanvas.tsx`, `flowTranslations.ts`                                        | Clavier, nom, description, position lue, contrastes ≥ 3:1                                                                                                         | 2 tests frontend, Chromium ; pas de lecteur d'écran réel      |
| Responsive design     | Absent                                                 | —                                                                                                 | —                                                                                                                                                                 | —                                                             |
| Finition visuelle     | Absent                                                 | —                                                                                                 | —                                                                                                                                                                 | —                                                             |

**Corrections scientifiques réellement obtenues.** Un théorème qui repose sur une déclaration importée du projet et ayant contourné le noyau n'est plus présenté comme validé. Une analyse menée avec d'autres options ou une autre version de Lean ne confirme plus rien.

**Troisième passe.** Une carte n'est plus présentée comme à jour quand le projet a changé sur le disque, quand un import a été synchronisé, ou quand le fichier ouvert a été modifié par un autre programme. Les projets Mathlib retrouvent la confirmation du noyau, que la première passe leur avait retirée par erreur.

**À reporter.** Cache des résultats de la sonde (avec l'accord du mainteneur), essai de la minimap avec un vrai lecteur d'écran et accessibilité (7), procédure Windows/macOS (8), finition visuelle avec captures réelles avant/après (9).

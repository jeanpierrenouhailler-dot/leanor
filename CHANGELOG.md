# Changelog

Toutes les évolutions notables de Lean Visual Lab sont documentées ici.
Le format s'inspire de [Keep a Changelog](https://keepachangelog.com/) ; les versions suivent le versionnement sémantique depuis la 0.1.0, publiées comme releases GitHub avec leur paquet Debian. Licence : MIT (`LICENSE`).

## [0.3.1] — 2026-12-27 — Vitrine LEANOR et mises à jour

### Ajouté

- Vérification de la dernière release GitHub au lancement et dans les paramètres ; un bandeau annonce une version plus récente.
- Pour ce dépôt privé, la vérification du bureau utilise GitHub CLI authentifié localement ; aucun jeton GitHub n’est envoyé au frontend ni intégré au paquet.
- Accès à la page officielle des téléchargements depuis l’application, avec les instructions d’installation du paquet Debian/Ubuntu.
- Vitrine responsive LEANOR, son audit préalable, son identité visuelle, sa structure et son rapport de validation.
- Paquet Debian amd64 construit localement et joint manuellement à la release GitHub avec son fichier SHA-256 ; la publication ne dépend pas de GitHub Actions.

### Modifié

- Numéro de version de l’application et de ses espaces de travail : `0.3.1`.
- README : instructions d’installation et de vérification du paquet, procédure de mise à jour intégrée et présentation de la vitrine.

## [Non publié]

### Modifié

- Vitrine servie sur le domaine **https://leanor.swinux.ch** (l’adresse `leanor.pages.dev` reste active) ; la commande d’installation devient `curl -fsSL https://leanor.swinux.ch/install.sh | sh`. URL canonique et image de partage absolues pour les aperçus de liens.

## [0.3.2] — 2026-12-29 — Logo, vitrine en ligne et tutoriel vidéo

### Ajouté

- Vitrine LEANOR : section « Tutoriel vidéo » avec le tutoriel français intégré depuis YouTube (mode confidentialité renforcée, chargement différé) et ses chapitres cliquables ; entrée « Tutoriel » dans la navigation.
- Vitrine publiée sur Cloudflare Pages : https://leanor.pages.dev ; script `npm run landing:deploy` pour la republier.
- Logo de l’application (un L qui se lit aussi ⊢, avec un but ouvert et un but fermé) : icône du bureau (PNG 512 px et ICO), favicon de l’application web et de la vitrine, et logo dans l’en-tête. Sources SVG et logotype dans `docs/assets/brand/`.
- Installation universelle en une commande : `curl -fsSL https://leanor.pages.dev/install.sh | sh` (script `apps/landing/public/install.sh`, servi par la vitrine). Il détecte le système et l’architecture, télécharge le paquet de la release GitHub, compare son empreinte SHA-256 au fichier `.sha256` publié, puis l’installe avec `apt` ; options `LEANOR_VERSION` et `LEANOR_DRY_RUN`. macOS et Windows (Git Bash) sont reconnus et reçoivent un message clair en attendant leurs paquets. Section « Installer » de la vitrine, avec bouton de copie.
- Tutoriel vidéo en français (scénario, narration, sous-titres, chapitres, textes YouTube) dans `video/`.
- README illustré : logotype, liens rapides, captures réelles de l’application (`docs/assets/screenshots/`) et section « Nouveautés de la 0.3.2 ».

### Modifié

- Vitrine : version annoncée, FAQ et liens de téléchargement mis à jour vers la release v0.3.2.
- Le dépôt étant devenu public, la vérification des mises à jour lit directement l'API publique de GitHub, y compris dans l'application de bureau : GitHub CLI n'est plus nécessaire. La commande native `get_latest_release` est retirée.
- Numéro de version de l’application et de ses espaces de travail : `0.3.2` ; paquet Debian amd64 construit localement et joint à la release GitHub `v0.3.2` avec son fichier `.sha256` (SHA-256 `ac1e42e387d56ee2379518530c06af6e23daaa055173172aeb2db4fd8e235d93`).

### Documentation

- **README** :
  - un tableau « Nouveautés de la 0.3.0 », avec l'endroit où trouver chaque nouveauté ;
  - une section « Cockpit de preuve » : la déclaration, la chronologie gardée, le projet entier et l'export ;
  - une section « Interface » sur la finition visuelle ;
  - l'état des tests sous forme de tableau ;
  - pour l'installation : `--reinstall` quand un paquet de même numéro est déjà installé, et le sha256 du paquet publié ;
  - de nouvelles limites et deux nouvelles lignes de dépannage.
- **CONTEXT** :
  - le paquet publié est installé chez le mainteneur, et son binaire est vérifié par sha256 ;
  - le tableau de suivi indique ce qui est publié en 0.3.0 ;
  - l'architecture nomme les fichiers ajoutés en 0.3.0, et les données gardées par l'application sont listées ;
  - les prochaines étapes sont détaillées, avec une liste d'essais de la 0.3.0 installée, et ce qui n'a pas été vérifié est mis à jour ;
  - de nouvelles limites (cockpit, projets partagés, pluriels) et de nouveaux pièges (publication d'une release, `--reinstall`, vérification du binaire installé).

### Vérifié

- Le paquet publié `Lean.Visual.Lab_0.3.0_amd64.deb` est installé chez le mainteneur : `dpkg -s` donne `0.3.0`, et le binaire installé a le même sha256 que celui du paquet. L'application n'a pas encore été essayée dans sa fenêtre.

## [0.3.0] — 2026-12-26 — Cockpit de preuve

### Ajouté

- **Chronologie gardée d'une session à l'autre** (cockpit) :
  - Les événements observés d'une déclaration sont enregistrés sur l'ordinateur (`lvl.cockpit.journals.v1`), au plus 40 déclarations et 100 événements chacune.
  - Les événements reconstruits ne sont pas gardés : ils sont relus dans la réponse de Lean.
  - Les sessions précédentes s'affichent à part, sous un titre daté, avant « Cette session » ; l'axe et les durées ne concernent que la session en cours.
  - Le bouton « Effacer l'historique de cette déclaration » les oublie.
  - Les détails techniques (`complete`, `dependencies`, `confirmed`…) sont traduits.
- **Cockpit du projet** (Explorateur, sélecteur « Cette déclaration / Tout le projet ») :
  - Ce que Lean lit dans les en-têtes : fichiers, imports entre fichiers, en-têtes en erreur, modules introuvables, profondeur des imports.
  - Les déclarations des fichiers dont la carte a été lue dans cette session : acceptées, avertissements, erreurs, en cours, non vérifiées. Le vert ne sert qu'aux déclarations acceptées.
  - Une observation d'une session précédente (`lvl.cockpit.files.v1`, 200 fichiers au plus) est montrée dans le tableau des fichiers, datée, sans être comptée.
  - La liste des déclarations suivies, avec leur nombre d'événements, d'analyses et de sessions.
  - Chaque fichier et chaque déclaration ouvre son cockpit.
- **Export du cockpit** (bouton « Exporter », pour une déclaration ou pour le projet) :
  - en JSON (schéma `lean-visual-lab/cockpit@1`, qui sépare les événements de cette session de ceux des précédentes) ;
  - ou en rapport Markdown lisible.
  - Le fichier `cockpit-<nom>-AAAAMMJJ-HHMM` est enregistré sur l'ordinateur ; rien n'est envoyé.
- **Finition visuelle (phase 5.1, section 9)** : audit de l'application réelle et douze défauts corrigés. Rapport avec les captures avant / après : `docs/reports/VISUAL_FINISH_PHASE_5_1.md`.
  - Les infobulles cachées n'élargissent plus la page : sur mobile, elle faisait 566 px pour un écran de 375 px.
  - L'accueil n'annonce plus « Lake n'est pas installé » pendant le démarrage du service.
  - La barre d'état affiche « Lean 4.37.1 », la version complète au survol. Elle passe à la ligne sur mobile.
  - Les textes comptés s'accordent : « 0 erreur », « 2 tactiques », « 1 objectif initial », « 3 fichiers affichés sur 3 ».
  - « Edit / View » deviennent « Éditer / Lire ». L'absence d'objectif au curseur est expliquée en français.
  - Entre 1024 et 1280 px, l'espace de travail passe sur deux colonnes ; le panneau de droite ne défile plus en largeur.
  - Les noms de déclarations gardent leur dernier segment visible.
  - Les barres de défilement et les listes suivent le thème sombre.

- **Créer un projet** (Accueil) : un nouveau projet Lean dans l'espace de travail.
  - **Partager le Mathlib de `mathlib-demo`**, choix par défaut dès qu'il est préparé : le projet déclare les paquets de `mathlib-demo` par `path`, avec sa version de Lean ; rien n'est téléchargé et le projet ne prend que quelques Mo.
    - `lake build --no-build Mathlib` vérifie d'abord, sans rien compiler, que ce Mathlib est à jour ; sinon la création s'arrête sans rien avoir compilé.
    - La compilation se fait avec `MATHLIB_NO_CACHE_ON_UPDATE=1`, pour que le crochet de Mathlib ne télécharge rien dans le dossier partagé, et s'arrête dès que Lake recompile un module qui n'est pas celui du projet.
  - **Avec sa propre copie de Mathlib** : `lake new <nom> math`, puis `lake exe cache get` et `lake build`.
  - **Sans Mathlib** : `lake new <nom> lib`, rien n'est téléchargé.
  - Avant le lancement : la commande, le dossier, ce qui sera téléchargé et l'espace disque occupé (affichés séparément : environ 0,5 Go d'archives, environ 8 Go une fois décompressées pour une copie de Mathlib), l'espace libre et un avertissement s'il est faible.
  - Pendant la création : les étapes, la dernière ligne de Lake et un bouton « Arrêter ».
  - Un dossier déjà existant n'est jamais réutilisé.
  - Nouvelles routes `GET /api/bridge/projects/create-status`, `POST …/projects/create` et `POST …/projects/create-cancel`.
- **Nouveau fichier** (Espace de travail) : un fichier `.lean` vide dans un dossier existant d'un projet approuvé, qui commence par `import Mathlib` si le projet dépend de Mathlib.
  - Il est refusé dans le projet de démonstration et par-dessus un fichier existant (écriture exclusive).
  - Il s'ouvre aussitôt dans l'éditeur.
  - Nouvelle route `POST /api/bridge/projects/create-file`.
- **Phase 6, cockpit de preuve** (Explorateur) : un sélecteur « Cockpit / Cartes détaillées » sous le titre de la page. Le cockpit résume la déclaration choisie, uniquement à partir des réponses de Lean déjà reçues :
  - un **verdict** (« Validé par le noyau », « Accepté, noyau non confirmé », « Erreur », « En cours », « Périmé »…), vert seulement quand le noyau a confirmé ;
  - le **pipeline de validation** en 7 étapes et 8 états (en attente, en cours, confirmée, échec, interrompue, non applicable, non observable, résultat incomplet), horizontal sur ordinateur et vertical sur tablette et mobile, avec le détail et les messages de Lean de chaque étape ;
  - l'**évolution des objectifs** avant et après chaque tactique, dans l'ordre du texte (Lean ne date pas l'exécution), les divisions de la preuve et le devenir des objectifs ;
  - la **répartition des tactiques** par mot-clé, par résultat et par effet ;
  - la **cartographie des dépendances** directes (graphe radial, par module, constantes du fichier, « sorry ») et les axiomes atteints ;
  - une **chronologie** qui sépare les événements vus par l'application de ceux lus dans la réponse finale de Lean ;
  - une **synthèse** dont chaque chiffre dit sa portée (projet, fichier, déclaration) ; une donnée absente s'affiche « non analysé », jamais 0.

  Chaque élément mène à la carte détaillée, au code ou à l'atelier (Proof Tree, Proof Timeline). Le choix de présentation est mémorisé (`lvl.explorer.presentation`) ; les cartes détaillées restent la présentation par défaut. Thèmes clair et sombre, français et anglais, aucune dépendance ajoutée. Rapport : `docs/reports/PROOF_ANALYTICS_PHASE_6.md`, avec ses captures avant / après.

- **Mini-carte accessible** : elle s'atteint au clavier (Tab), les flèches déplacent la partie visible (Maj : plus vite), et un lecteur d'écran dit ce qui est visible (« 3 élément(s) sur 6, de 19 à 81 % de la largeur… »). Ses couleurs « Avertissement », « Non vérifié » et « Non applicable » passent au-dessus d'un contraste de 3:1 ; « Non applicable » est dessiné vide.
- **Phase 5.1, performances et cartes à jour** :
  - Un fichier ouvert modifié par un autre programme est signalé par un bandeau, avec « Recharger depuis le disque » et « Garder la version de l'éditeur ». L'application relit le fichier quand sa fenêtre revient au premier plan, puis toutes les 5 secondes.
  - Si un import, le lakefile, `lean-toolchain` ou `lake-manifest.json` a changé sur le disque depuis que Lean a ouvert le fichier, la seconde vérification ne confirme plus rien et demande de rouvrir le fichier.
  - La carte du projet est rechargée après une synchronisation avec Lean, un enregistrement ou un fichier ajouté. Avant, elle restait celle du début de la session.
  - Mesures réelles des temps d'analyse et de la mémoire sur quatre projets, dont `mathlib-demo` (rapport, section 9).

- **Phase 5.1, priorités P1 (analyse Lean)** :
  - Les appels réciproques d'un bloc `mutual` (`ev → od`, `od → ev`) apparaissent dans la carte du fichier, avec une relation distincte « appelle dans le source ». Ils sont lus dans les arbres d'information de l'élaborateur de Lean, car le terme compilé ne les montre plus.
  - Chaque carte dit ce qu'elle couvre (« Ce que couvre cette carte ») : fichiers ou déclarations affichés sur trouvés, déclarations non analysées, réponses du noyau, dépendances au `sorry` indéterminé.
  - Une tactique répétée (`repeat`, `all_goals`) est signalée comme une seule étape dont les passages sont fusionnés.

- **Phase 5.1, priorités P0 (noyau et environnement Lake)** : un théorème qui repose sur une déclaration d'un autre fichier du projet compilée sans le noyau (`debug.skipKernelTC`) est désormais refusé, avec le message du noyau, au lieu d'être affiché « Validé ». Les théorèmes, définitions et axiomes importés du projet sont redonnés au noyau. La seconde vérification applique les options du lakefile (`lake setup-file`), compare sa version de Lean et ses options à celles de la session, et ne confirme plus rien hors d'un environnement équivalent. Les limites sont affichées : bibliothèques reprises de leurs fichiers compilés, types inductifs importés non revérifiés, constante refusée sans place dans le texte. Rapport : `docs/reports/VALIDATION_FLOW_MAP_PHASE_5_1.md` (phase non terminée).
- **Fichier enregistré en vert** : dans « Fichiers du projet », le fichier ouvert s'affiche en vert avec une coche « enregistré sur le disque » quand l'éditeur contient ce qui est sur le disque, et en orange quand il ne l'est pas.

- **Modifications non enregistrées signalées et protégées** (Espace de travail) : une pastille « Non enregistré » près du bouton « Enregistrer » et dans l'éditeur, un point orange sur le fichier dans la liste, et « Non enregistré » / « Enregistré » sous l'éditeur (au lieu de « Modifié localement » / « Synchronisé LSP »). Après un rapatriement depuis la Bibliothèque, un message dit que le théorème a été ajouté au fichier mais pas enregistré, avec un bouton « Enregistrer ». Avant d'ouvrir un autre fichier ou projet, de fermer, renommer ou recharger le projet, ou de fermer la fenêtre de l'application de bureau, l'application demande « Enregistrer et continuer », « Continuer sans enregistrer » ou « Annuler » ; dans un navigateur, quitter la page demande confirmation.

- **Index alphabétique des théorèmes** (Bibliothèque) : les 192 589 théorèmes et lemmes de Mathlib présents sur l'ordinateur, rangés par lettre puis par sujet. Seul l'alphabet est affiché au départ ; une lettre ouvre ses sujets (filtrables), un sujet ses théorèmes, 50 à la fois. Le sujet est l'espace de noms qui contient directement le théorème (`Nat.Prime.two_le` → P › Prime, avec `Int.Prime`, `PNat.Prime`…). Chaque théorème peut être lu dans sa source ou rapatrié dans l'éditeur, et un sujet peut être envoyé à la recherche plein texte. Nouvelle étape dans l'aide de l'écran. Nouvelles routes `POST /api/bridge/mathlib/alphabet`, `…/alphabet/letter` et `…/alphabet/topic`.

- **Exemples Mathlib prêts à l'emploi** : le projet `mathlib-demo` contient désormais `MathlibDemo/Catalogue.lean`, qui rassemble les 18 théorèmes de la Bibliothèque. Pour chacun : le `#check` de l'énoncé Mathlib et un théorème nommé `exemple_…` qui l'utilise (visible dans les déclarations, la chronologie et l'Explorateur). Le fichier est écrit à la préparation de Mathlib, ou une seule fois pour un projet déjà prêt s'il manque ; un fichier existant n'est jamais écrasé. La page Bibliothèque propose un bouton « Ouvrir les exemples ». Les 18 théorèmes ont été vérifiés par Lean 4.37.0-rc2 avec Mathlib, sans erreur ni avertissement.

- **Menu « Guides »** : une nouvelle page de documentation explique comment préparer un cas complexe avant que Lean puisse vérifier. Premier guide : une preuve du dernier théorème de Fermat issue du dépôt `mathcommunity/oai-math-revised`, qui la déduit de la conjecture de Beal (655 fichiers, Lean v4.34.1, Mathlib `d13f23b`). Il propose 9 étapes avec des commandes à copier, une grille pour lire le résultat et les limites de l'application. La page indique que le guide n'a pas été exécuté ; l'application ne télécharge ni ne compile rien.

- **Aide contextuelle sur chaque écran** : à la première visite de l'Accueil, de l'Espace de travail, de l'Explorateur, de la Documentation, de la Bibliothèque ou des Guides, une petite carte propose de découvrir l'écran en quelques étapes. Chaque étape met en évidence un élément réel de la page, et signale quand cet élément n'est pas encore affiché. Le bouton « Aide de cet écran » de la barre d'outils la relance ; le réglage « Aide à la première visite d'un écran » (Paramètres) permet de la désactiver ou de la reproposer sur tous les écrans. Échap ferme l'aide, les flèches passent d'une étape à l'autre.

- **Recherche par forme d’énoncé avec Lean** (Bibliothèque) : avec une session connectée sur `mathlib-demo`, la commande `#find` de Mathlib cherche les théorèmes dont la conclusion a une forme donnée (`_ + _ = _ + _`, `Nat.Prime _ → 2 ≤ _`). Les réponses viennent de Lean lui-même ; chaque résultat peut être rapatrié dans l’éditeur. La première recherche d’une session prend plusieurs minutes, les suivantes quelques secondes. Nouvelle route `POST /api/bridge/mathlib/find`.
- **Recherche dans tout Mathlib** (Bibliothèque) : une fois le projet `mathlib-demo` préparé, toutes les déclarations de Mathlib présentes sur l'ordinateur (environ 245 000) peuvent être cherchées par nom ou par mots. Chaque résultat montre sa nature, son fichier, son énoncé et sa description ; « Voir la source » affiche la déclaration complète ; « Rapatrier dans l'éditeur » ajoute son `#check` au fichier ouvert pour que Lean le vérifie. La recherche lit le texte des sources, sans téléchargement ni appel à Lean, et l'indique. Nouvelles routes `POST /api/bridge/mathlib/search` et `POST /api/bridge/mathlib/source`.

- **Les Fondamentaux de Lean** (nouveau menu « Fondamentaux ») : un tutoriel écrit progressif pour apprendre Lean 4 et Mathlib 4, en 9 chapitres (introduction et prérequis, installation avec l'espace disque et la mémoire mesurés, premiers pas, fondamentaux du langage, preuves, Mathlib, exercices, aller plus loin, erreurs fréquentes). 33 exemples résolus, 10 exercices progressifs avec indice et corrigé détaillé, 11 erreurs fréquentes avec le message exact de Lean, un mode « pas à pas » qui montre l'état de la preuve avant chaque ligne, un suivi des exercices réussis, et des liens vers le glossaire. Toutes les réponses de Lean affichées ont été produites par Lean 4.37.0-rc2 (et Mathlib `dee8aeb`) ; la page compare la version de la session Lean avec celle des exemples. Aide contextuelle de l'écran en 5 étapes.
- **Vérification et mise à jour du tutoriel** : `npm run tutorial:check` compile chaque exemple avec le vrai Lean et signale tout écart avec les réponses affichées ; `-- --record` enregistre les nouvelles réponses ; `npm run tutorial:export` régénère le projet Lean `lean/examples/fundamentals` (avec `lakefile.lean`). Un test d'intégration fait la même vérification.
- **Glossaire enrichi** : 39 nouveaux termes (Type, univers, def, #eval, simp, omega, induction, Prop et Type, ∀, ∃, noyau, autoImplicit, Lean 3…), chacun avec un identifiant stable ; les termes du tutoriel y mènent directement, l'entrée visée étant mise en évidence. Le code des définitions est affiché comme du code.

### Corrigé

- Sur un projet Mathlib avec Lean 4.37, aucune preuve n'obtenait la confirmation du noyau : la réponse de `lake setup-file` (près de 8 Mo) était tronquée, les options du lakefile passaient pour illisibles et l'environnement pour inconnu. La réponse est maintenant lue en entier.

### Modifié

- **Numéro de version 0.3.0** dans les paquets du dépôt (commit `27551ea`), publié comme release GitHub `v0.3.0` avec le paquet `Lean.Visual.Lab_0.3.0_amd64.deb`.
- **Taille des fichiers** : après « Enregistrer », la taille affichée dans « Fichiers du projet » est celle du fichier enregistré (elle restait l'ancienne).
- **Tests de l'Explorateur** : les attentes de deux tests qui échouaient parfois sur une machine chargée passent de 1 à 4 s.
- **Bibliothèque** : la ligne de résultat (nom, nature, fichier, énoncé, source, rapatriement) est partagée par la recherche et l'index alphabétique ; l'aide de l'écran passe à 6 étapes.
- **Barre de navigation** : avec un septième menu, la barre complète s'affiche à partir de 1280 px de large ; en dessous, la rangée défilante prend le relais (elle débordait de la fenêtre à 1024 px).
- **Glossaire** : la définition de Lean 4 nomme ses auteurs (Leonardo de Moura, la Lean FRO et la communauté).
- **Recherche Mathlib** : « 1 résultat » au singulier au lieu de « 1 résultats ».
- **Bibliothèque** : le sous-titre explique que tout Mathlib est sur l'ordinateur une fois le projet préparé, au lieu de laisser croire que seuls les exemples du catalogue sont accessibles.
- **Parcours guidé masqué par défaut** : le panneau « Parcours guidé » n'apparaît plus au lancement. Un nouveau réglage « Parcours guidé : Affiché / Masqué » dans Paramètres (sous « Apparence ») permet de l'afficher ou de le masquer ; le choix est mémorisé dans le navigateur (`lvl.guidedWorkflow.visible`). La visite guidée (boussole) n'est pas concernée.

### Documentation

- **26 décembre 2026, release 0.3.0** : README (badge, installation du paquet 0.3.0, cockpit du projet, export, chronologie gardée), CONTEXT et CHANGELOG mis à jour.
- **26 décembre 2026** : README, CONTEXT et CHANGELOG mis à jour pour le cockpit de preuve (phase 6) et le numéro de version 0.3.0.
- **24 décembre 2026, fin de journée** : README complété (sommaire des trois outils Mathlib, espace disque et mémoire mesurés, `LEAN_WORKSPACE_ROOT` pour que le serveur web trouve `mathlib-demo`, outils dans l'ordre de la page, nouvelles limites et lignes de dépannage, état des tests, nom des paquets locaux) ; CONTEXT complété (état de chaque commit, paquet installé, mesures de l'index, prochaines étapes dans l'ordre, points non vérifiés, limites de l'index, pièges d'installation et du serveur de test).
- README et CONTEXT mis à jour pour la version 0.2.0 : installation du paquet Debian, construction du `.deb` sans réseau, et liste de ce qui reste à faire.
- **README réécrit** : sommaire, icônes, badges, tableaux (état du projet, prérequis, variables, dépannage, documents), nouvelle section « Exemples Mathlib » et démarrage rapide qui rappelle « Connecter Lean » puis « Synchroniser avec Lean ».
- **CONTEXT complété** : chronologie détaillée de tout ce qui a été fait depuis le 13 décembre 2026, environnement local du mainteneur, et liste complète de ce qui reste à faire (prochaine version, points non vérifiés, limites connues, contraintes de travail).
- README : la construction du paquet Debian lance elle-même la compilation de l'interface et du bridge ; ajout de la commande pour réinstaller un paquet local. CONTEXT : menu « Guides », paquet `0.2.0+cbaf616`, et pièges de construction et d'essai du `.deb`.

### Vérifié

- Chronologie gardée, cockpit du projet, export et finition visuelle :
  - lint, format et build passent ;
  - 500 tests unitaires, frontend et sécurité (21 nouveaux), 64 tests d'intégration et `npm run tutorial:check` (76 compilations) passent ;
  - dans Chromium, avec le vrai Lean 4.14.0 sur `phase0-demo` : après un rechargement de la page, la session précédente est montrée à part et le fichier analysé est daté sans être compté. Écrans essayés : bureau 1024 px, tablette, mobile ; thèmes clair et sombre.
  - Le téléchargement du fichier exporté n'a été vérifié que par les tests.
- Mathlib partagé : 479 tests unitaires, frontend et sécurité et 64 tests d'intégration passent. Sur une copie de `mathlib-demo` dans Chromium : projet `MesTheoremes` créé en 6 secondes, 9 Mo ; Lean 4.37.0-rc2 y vérifie un théorème qui utilise Mathlib. Après une modification volontaire d'un fichier de Mathlib dans la copie, la création s'arrête sans rien compiler. Dans ces essais, le seul fichier écrit dans les paquets partagés est le marqueur `.trace.nobuild` de Lake. L'empreinte du vrai `mathlib-demo` est restée identique.
- Créer un projet et Nouveau fichier : 472 tests unitaires, frontend et sécurité (15 nouveaux) et 64 tests d'intégration passent. Dans Chromium, sur un espace de travail temporaire : projet `Seul` créé sans Mathlib par le vrai Lake (Lean 4.37.1), approuvé, puis fichier `Seul/MesTheoremes.lean` créé et ouvert. La création avec Mathlib (téléchargement) n'a été vérifiée que jusqu'à l'écran de confirmation.
- Cockpit de preuve : lint, format et build OK ; 457 tests unitaires, frontend et sécurité passent (27 nouveaux) ; validation dans Chromium avec le vrai Lean 4.14.0 sur `phase0-demo` (bureau, tablette, mobile ; clair et sombre ; français et anglais ; théorème validé, théorème en erreur, analyse en cours, données partielles, Lean déconnecté). Tests d'intégration non relancés (pont Lean inchangé). Pas encore essayé dans l'application installée.
- Les 18 théorèmes de `Catalogue.lean` compilent avec Lean 4.37.0-rc2 et Mathlib, sans erreur ni avertissement.
- Un paquet local `0.2.0+095eabe` (non publié) a été installé et essayé par le mainteneur le 22 décembre 2026 : l'application installée crée `Catalogue.lean` dans `mathlib-demo` et l'ouvre depuis la Bibliothèque.
- Menu « Guides » : 310 tests unitaires, frontend et sécurité passent ; la page a été contrôlée dans Chromium (bureau, mobile, thème sombre). Le paquet local `0.2.0+cbaf616` (non publié) a été installé et essayé par le mainteneur le 23 décembre 2026. Le guide lui-même n'a pas été exécuté.
- Aide contextuelle : 322 tests unitaires, frontend et sécurité passent (dont 12 nouveaux) ; les 29 étapes des 6 écrans ont été parcourues dans Chromium (bureau, mobile, thème sombre, anglais). Pas encore essayée dans l'application de bureau.
- Recherche par forme d’énoncé : 352 tests unitaires, frontend et sécurité passent ; avec le vrai Lean sur une copie de `mathlib-demo` : première recherche en 225 s, suivantes en 5 à 50 s, erreur de motif signalée. Parcours complet dans Chromium sur une copie de `mathlib-demo` : `Nat.Prime _ → 2 ≤ _` → `Nat.Prime.two_le`, rapatrié puis « Vérifié par Lean 4 (0 erreur) ».
- Tutoriel « Fondamentaux » : `npm run tutorial:check` (64 exemples, 76 compilations) sans écart ; 376 tests unitaires, frontend et sécurité et 54 tests d'intégration passent ; page contrôlée dans Chromium (bureau, mobile, thème sombre, anglais).
- Index alphabétique : 392 tests unitaires, frontend et sécurité et 54 tests d'intégration passent ; dans Chromium avec le vrai Mathlib : P → 295 sujets, Prime → 158 théorèmes, envoi à la recherche.
- Paquets locaux `0.2.0+927414c` puis `0.2.0+0a297a5` (non publiés) construits sans réseau et installés par le mainteneur le 24 décembre 2026 ; le second contient toutes les nouveautés ci-dessus.
- Recherche Mathlib : 341 tests unitaires, frontend et sécurité et 52 tests d'intégration passent ; 3 000 noms tirés de l'index passés à `#check` avec le vrai Lean + Mathlib : 2 980 reconnus ; parcours complet dans Chromium sur une copie de `mathlib-demo` jusqu'à « Vérifié par Lean 4 (0 erreur) ».

## [0.2.0] — 2026-12-21 — Explorateur de validation

### Ajouté

- **Page « Explorateur »** (`packages/visualizations/src/ValidationFlowMap`, `apps/web/src/components/ExplorerView.tsx`) : carte interactive d'un théorème, avec ses buts, ses tactiques, ses branches et le verdict de Lean. Chaque nœud et chaque relation indique sa provenance ; ce que Lean ne rapporte pas est affiché « non observable ». Voir `docs/specifications/VALIDATION_FLOW_MAP.md`.
- **`POST /api/bridge/proof-flow`** : observation d'une déclaration pour une version exacte du document ; annulée quand le client se déconnecte.
- **Dépendances et axiomes d'un théorème** (`POST /api/bridge/proof-flow/dependencies`) : analyse à la demande, regroupée par fichier, bibliothèque et module, qui distingue l'énoncé de la preuve. Un théorème qui repose sur un `sorry` importé ou sur un axiome ajouté passe de « Validé » à « Avertissement ».
- **Carte du projet et des fichiers** (`POST /api/bridge/proof-flow/project` et `/file`) : navigation Projet › Fichier › Élément, avec les imports lus par Lean, les modules introuvables et les liens entre déclarations.
- **Étapes de la validation** : une bande au-dessus de la carte d'un théorème indique ce que Lean a confirmé, de la lecture des imports au noyau, avec ses messages. L'analyse des dépendances distingue une erreur de syntaxe des autres et fait revérifier la preuve par le noyau : une preuve qui l'avait contourné passe en « Erreur ». Un import introuvable est expliqué dans la page.
- **Se repérer dans une carte** : recherche et filtres qui estompent le reste sans le retirer, mini-carte, et niveaux Découverte, Intermédiaire et Expert partagés avec l'espace de travail.
- **Exporter et comparer** : export d'une carte en SVG, PNG ou JSON, préparé sur l'ordinateur, sans le chemin du dossier ; comparaison d'une déclaration avec ses versions précédentes (verdict, énoncé, code, étapes, buts, dépendances), chaque version gardant le verdict de Lean.
- **Explication d'un élément par l'IA** : dans l'Explorateur, l'assistant pédagogique explique une déclaration, un but, une étape, le verdict ou une constante utilisée, à partir des seules données de Lean de cet élément ; l'explication est marquée « Proposition d'IA » et ne change aucun statut.
- **Historique conservé** : les versions d'une déclaration restent comparables après la fermeture de l'application (8 par élément, sur cet ordinateur), avec deux boutons pour les oublier.
- **Explications de l'IA dans les exports** : jointes au choix en SVG, PNG et JSON, toujours séparées de ce que Lean rapporte.
- **Widgets Lean** (`POST /api/bridge/widgets`) : l'espace de travail affiche le contenu HTML et SVG de `ProofWidgets4` (`#html`, `HtmlDisplay`) à la ligne du curseur, sans exécuter de JavaScript ; les autres widgets sont nommés. Voir `docs/specifications/LEAN_WIDGETS.md`.
- **Reconnexion au bridge** : la perte de connexion est signalée et la reprise automatique ; le texte non enregistré est conservé et Lean n'est jamais relancé sans l'utilisateur.

### Corrigé

- **Version de Lean affichée** : la barre du haut montre la version que la session utilise vraiment, ou celle que le projet demande avant la connexion, au lieu de la version par défaut de l'ordinateur.
- **Service de l'application installée** (`apps/desktop/src-tauri/src/lib.rs`) : elle utilise toujours celui de son paquet, même sur un ordinateur qui contient aussi le dépôt. `LEAN_VISUAL_LAB_ROOT` permet encore de choisir les sources.
- **Encadré « Exemple statique »** : il ne demande plus de connecter Lean quand Lean est déjà connecté.
- **Exports dans l'application de bureau** : la fenêtre déclare un gestionnaire de téléchargement, sans lequel macOS annule l'enregistrement ; seuls les fichiers fabriqués par la page sont acceptés.
- **Réglages de l'IA bloqués par un catalogue lent** : les délais d'OpenRouter couvrent maintenant toute la réponse, et pas seulement ses en-têtes.
- **Nature des déclarations** : les fonctions et définitions ne sont plus présentées comme des théorèmes ; leur nature vient des jetons sémantiques de Lean.
- **Récupération `-32801`** : un texte dépassé n'est plus renvoyé à Lean quand le document a changé pendant une requête.
- **« Vérifié par Lean 4 » annoncé trop tôt** : le badge attend maintenant que Lean ait fini de traiter la version exacte du document. Un fichier long à traiter pouvait être annoncé « vérifié » avant que Lean ne signale son erreur.
- **Lean restait en mémoire** après la fin d'une session où un fichier avait été rouvert. Le fichier est désormais fermé avant d'être rouvert, et l'arrêt porte sur `lake` et sur tous les processus qu'il a lancés.
- **Connexion bloquée après des rechargements de page** : la session d'une page fermée ou rechargée s'arrête après 5 secondes, ou tout de suite si une nouvelle connexion a besoin de la place.
- **Application desktop** : fermer la fenêtre arrête le bridge et Lean, et libère le port 43120, même si l'application s'interrompt brutalement. En mode dépôt, l'application lance `node --import tsx` au lieu de `npx tsx`.

### Modifié

- Le menu compact s'affiche sous 1024 px de large (768 px auparavant).

## [0.1.3] — 2026-12-19

### Corrigé

- **Node.js introuvable quand l'application est ouverte depuis le Finder** (`apps/desktop/src-tauri/src/lib.rs`) : après le `PATH`, l'application cherche `node` dans les emplacements de Homebrew, de l'installateur nodejs.org, de MacPorts, Volta, mise et nvm (version la plus récente).

## [0.1.2] — 2026-12-19

### Corrigé

- **Démarrage du Lean Bridge sous Windows** (`apps/desktop/src-tauri/src/lib.rs`) : le préfixe `\\?\` du chemin de ressources, que Node.js ne sait pas charger, est retiré ; le dossier utilisateur est lu dans `USERPROFILE` quand `HOME` est absent ; aucune console ne s'ouvre à côté de l'application.

### Ajouté

- **Icône Windows** (`icons/icon.ico`), requise pour compiler l'application sous Windows.

## [Non publié] — Audit global, stabilisation P0/P1/P2 et ergonomie avancée

### Ajouté

- **Affichage progressif à 3 niveaux** (`discovery` / `intermediate` / `expert`) mémorisé dans `localStorage` (`WorkbenchView`, `ProofStateView`, `ProofTreeGraph`, `ProofFlowVisualizer`) : masque les identifiants `mvarId`, formes explicites et coordonnées colonne en mode découverte tout en conservant toujours le bandeau d'autorité Lean 4.
- **Arbre de preuve avancé (`ProofTreeGraph`)** : contrôles de zoom (`75%`, `100%`, `125%`, `150%` + réinitialisation), pliage/dépliage par branche parente, mode compact automatique pour les grands graphes (`> 10` branches ou `> 16` nœuds), surlignage du chemin actif et badge explicite `parent heuristique` lorsqu'un regroupement n'a pas de `mvarId`.
- **Navigation clavier et contexte temporel (`ProofFlowVisualizer`)** : flèches, `Home` et `End` (ignorés dans les champs de saisie), et précision « état avant tactique » dans l'en-tête d'étape.
- **Annulation et vérification de toolchain Mathlib** (`services/lean-bridge/src/mathlib.ts`, `POST /api/bridge/mathlib/cancel`, `MathlibLibraryView`) : bouton d'annulation pendant l'installation, sonde d'outils hôtes et état explicite `incompatible_toolchain` sans `elan`, mention de provenance du catalogue curaté.
- **Exemples Lean progressifs** (`lean/examples/phase0-demo/Phase0Demo/ProgressiveExamples.lean`, importé dans `Phase0Demo.lean` et embarqué dans `tauri.conf.json`) : 4 théorèmes progressifs (arithmétique, branchement, quantificateurs, récurrence) sans modifier `Basic.lean`.
- **Gouvernance OSS & CI** : création de `CONTRIBUTING.md`, `SECURITY.md`, `docs/RELEASE_READINESS.md` (signalement bloquant de l'absence de `LICENSE`), et workflow `.github/workflows/ci.yml` complété (`bun install --frozen-lockfile`, `bun audit`, `npm run build:bridge`).
- **Rapports d'audit & tests de non-régression** : `docs/reports/{IMPROVEMENT_AUDIT,IMPROVEMENT_IMPLEMENTATION,TEST_RESULTS,REMAINING_ISSUES}.md` et couverture étendue (versionnage LSP, `-32801`, DNS rebinding, mutations, OpenRouter XML, UX/accessibilité).

### Corrigé

- **Cohérence stricte de version des diagnostics et états de preuve** (`packages/proof-model`, `services/lean-bridge`, `apps/web`) : un buffer sale (`documentDirty`) renvoie `not_verified`, un décalage de version renvoie `checking`, les notifications LSP obsolètes ou pour fichier fermé sont rejetées, les requêtes frontend concurrentes utilisent des gardes séquentiels (`fileOpSeqRef`, `proofQuerySeqRef`, `timelineSeqRef`, `subexprSeqRef`), et les fiches de sous-expression devenues obsolètes après édition affichent un avertissement explicite.
- **Récupération `-32801` généralisée** (`bridgeService.ts`, `lspClient.ts`) : la réouverture automatique après redémarrage du worker Lean couvre désormais `getDocumentSymbols`, `getProofTimeline`, `getSubexprInfo` et `getProofInformation` (1 réessai borné).
- **Durcissement sécurité bridge & IA** : rejet des en-têtes `Host` non-loopback (`403 HOST_NOT_ALLOWED`), `X-Forwarded-Host` ignoré hors `trustProxy: true`, capacité bornée de `SessionTokenManager` (`500` jetons), interdiction de supprimer/renommer `LEAN_WORKSPACE_ROOT` (`403 WORKSPACE_ROOT_PROTECTED`), sauvegarde `saveProjectFile` bornée à `1 MiB` hors symlinks et dossiers `.git`/`.lake`/cachés, isolement XML `<lean_context>`/`<learner_question>` et lectures JSON bornées dans `openRouter.ts`.
- **Transparence IA & accessibilité** : fermeture de `SettingsModal` via `Échap`, affichage du modèle actif et des champs exacts transmis dans `AiAssistantCard`, suppression des pastilles `rounded-full` dans les composants audités, suppression de la dépendance inutilisée `@google/genai`.

## [Non publié] — Parcours guidé (aide à la décision façon IDE)

### Corrigé

- **Synchronisation récupérable quand le worker Lean perd le fichier** : lors d'un changement de projet, le worker LSP peut redémarrer pendant la préparation des imports (typiquement le premier `import Mathlib.Tactic` déclenchant le setup Lake) et oublier tous les fichiers ouverts — le `didChange` de « Synchroniser avec Lean » était alors ignoré en silence, aucun diagnostic ne sortait jamais et toute nouvelle synchronisation restait vaine. Le bridge détecte désormais l'absence totale d'activité LSP après une mise à jour et rouvre le document (roux de récupération aussi sur l'erreur `-32801` « closed file » lors de l'interrogation de l'état de preuve), ce qui ré-enregistre le fichier et relance l'élaboration ; l'utilisateur peut toujours se récupérer en re-synchronisant.
- **« Vérification Lean en cours » ne tourne plus indéfiniment** : avec un projet Mathlib, le premier `import Mathlib.Tactic` peut élaborer plusieurs minutes et, si le serveur LSP restait bloqué, le bouton d'attente ne s'effaçait jamais. Un garde-fou de 3 minutes armé à chaque « Synchroniser avec Lean » affiche désormais un message clair (FR/EN) — gros imports possiblement longs, moteur vraisemblablement bloqué, invitation à consulter les journaux puis relancer — ; le voyant est effacé dès que Lean publie des diagnostics, dès que la file de traitement se vide, et à chaque déconnexion, fermeture de projet ou changement de fichier. L'infobulle du bouton de synchronisation prévient désormais qu'un import Mathlib peut prendre plusieurs minutes au premier lancement.
- **Détails techniques sortis de l'interface courante** : la chaîne d'outils et l'état Mathlib du projet ne s'affichent plus en permanence dans le panneau « Projet & Fichiers » — repliés derrière un lien « Détails techniques », utiles uniquement pour diagnostiquer un problème. Les versions brutes lean/lake/elan quittent la zone « Service Lean » de l'atelier (elles restent dans Paramètres → « État du système », qui gagne aussi la chaîne d'outils et le statut Mathlib du projet ouvert).

### Modifié

- **Modales dédiées renommage / suppression de projet** (`apps/web/src/components/ProjectActionModal.tsx`) : remplacement des boîtes natives `window.prompt` et `window.confirm` par `ProjectRenameModal` et `ProjectDeleteModal` (validation côté client, fermeture par `Échap`, chemin complet affiché lors de la suppression, fermeture propre de la session Lean active avant renommage).
- **Garde-fou affiné via `$/lean/fileProgress` granulaire** (`apps/web/src/App.tsx`, `WorkbenchView.tsx`) : la progression réelle par ligne (`L<ligne>/<total>`) s'affiche pendant l'élaboration Lean ; la temporisation d'inactivité (3 min) se réarme lorsque des plages `fileProgress` progressent réellement (plafond de sécurité de 10 min), et les arrêts fatals `kind === 2` terminent immédiatement l'état d'attente.
- **Scan récursif de `LEAN_WORKSPACE_ROOT`** (`services/lean-bridge/src/bridgeService.ts`) : la liste des projets découvre désormais les projets Lean situés dans les sous-dossiers (profondeur max 4, anti-boucle via `realpath`, exclusion `.lake`, `.git`, `node_modules`, `build`, `target`) avec recherche par chemin et désambiguïsation des homonymes dans l'UI.
- **Zone « Projet & Fichiers » dynamique** : le panneau liste désormais tous les projets Lean de l'espace de travail utilisateur (`LEAN_WORKSPACE_ROOT`) avec une **recherche live**, clic pour ouvrir un projet, **enregistrement sur disque** du fichier en cours (bouton « Enregistrer », projet utilisateur approuvé uniquement), **renommage** du dossier du projet et **suppression** définitive (confirmations explicites ; le projet de démonstration isolé reste protégé et non destructif ; renommer/supprimer exigent la fermeture de la session Lean et réinitialisent l'approbation de confiance).
- **Page « Faisabilité & Protocole » retirée de la navigation** : son contenu (synthèse technique LSP, données accessibles, limites, recommandation) est désormais une section d'information repliable dans les Paramètres.
- **Détection d'environnement corrigée** (régression) : quand la toolchain par défaut d'elan (ex. « stable ») n'est pas installée localement, le proxy `~/.elan/bin/lean` démarre un téléchargement et bloque au-delà du délai d'attente — Lean installé apparaissait « not found » et « Vérifier environnement » semblait sans effet. Le détecteur sonde désormais directement les binaires réels des toolchains installées (`~/.elan/toolchains/*/bin`) en repli, et la section « État du système » affiche les notes honnêtes du diagnostic.
- **Accueil allégé** : les panneaux « État réel de l'environnement détecté » et « Ce que cette application garantit » quittent la page d'accueil et rejoignent la modale Paramètres, dans une nouvelle section « État du système » (outils elan/lean/lake détectés, bouton « Vérifier environnement », règle d'autorité formelle, garanties techniques). L'accueil n'affiche plus qu'un avis ambre en cas de problème (outil manquant ou environnement indisponible), qui explique d'ouvrir les Paramètres et comment installer ce qui manque ; tout va bien, aucune mention n'encombre la page.
- **« Connecter Lean » ne connecte que le moteur** : le bouton de connexion démarre uniquement la session LSP ; il n'ouvre plus le projet de démonstration ni un fichier automatiquement. C'est ensuite le parcours guidé qui met en surbrillance l'étape suivante (« Ouvrir un projet ») — les étapes ne sont cochées que lorsque l'utilisateur les réalise réellement, le parcours garde tout son sens.
- **Démo automatique de la visite guidée** : la passe « suivi » de chaque étape du mode démo est désormais déclarée explicitement par l'étape concernée (déclarations : ouvrir le fichier de théorèmes puis cliquer une déclaration ; inspection : interroger l'état puis cliquer un terme ; graphe : basculer l'onglet puis cliquer une branche ; réglages IA : ouvrir puis refermer la modale). L'étape « Ouvrir un projet » ne déclenche plus de navigation parasite après l'ouverture du projet de démonstration (le bouton de l'accueil y conduit déjà).

### Ajouté

- **Panneau « Parcours guidé »** (`apps/web/src/components/GuidedWorkflow.tsx`, présent sur toutes les pages) : liste des 6 étapes du parcours canonique — connecter le moteur Lean, ouvrir un projet, choisir un contenu (fichier ou import Mathlib), synchroniser avec Lean, explorer la preuve, lire le résultat — avec compteur de progression et réduction en pastille (état mémorisé).
- **Surbrillance contextuelle** : l'étape à faire maintenant est mise en évidence directement sur l'interface réelle (contour bleu pulsé via les ancres `data-tour` existantes, défilement automatique vers l'élément) ; si l'élément se trouve sur une autre page, le panneau propose un bouton « Y aller ».
- **Verdict final vert/rouge** : la dernière étape cible l'ancre `verification-result` (nouvelle, zone inférieure de l'atelier) et l'entoure en vert (`verified_by_lean`) ou en rouge (`failed_in_lean`), avec le libellé explicite du critère de validation à chaque étape (« Validé quand… »).
- **Retour en arrière** : chaque étape est cliquable — un clic y repositionne l'aide (défilement + surbrillance de l'écran ou du champ à revalider, même pour une étape déjà terminée), un bouton « Reprendre le suivi automatique » (ou un second clic sur l'étape) restaure le suivi automatique.
- **Panneau déplaçable** : l'en-tête sert de poignée de glissement (souris et tactile) pour déposer le panneau où l'on veut — il n'obstrue plus le résultat ; la position est mémorisée, maintenue dans la fenêtre au redimensionnement, et les boutons de l'en-tête conservent leur clic.
- **Badge de vérification dans la barre de l'éditeur** (`VerificationBadge`) : le verdict vert/rouge de la synchronisation est dupliqué à droite de la barre du code Lean — visible immédiatement après chaque « Synchroniser avec Lean » — et un clic ouvre l'onglet « Résultat de vérification » en bas pour le détail.
- **Distinction fichiers Lean / fichiers de paramètres** : `lakefile.toml`, `lean-toolchain`, `lake-manifest.json` (et tout fichier non `.lean`) sont affichés avec une icône dédiée, un badge « paramètres », une explication spécifique de leur rôle au survol, une notice dans l'éditeur (« non exécutable par Lean ») et la synchronisation y est désactivée — impossible de les confondre avec du code à vérifier.
- **Lien documentation cliquable sur l'accueil** : « Nouveau sur Lean ? Ouvrez la Documentation… » devient un vrai bouton qui ouvre directement la page Documentation (glossaire + encyclopédie).
- **Contenu pédagogique FR/EN** complet (instructions, critère de succès de chaque étape, nom des pages), pensé pour un utilisateur qui ne connaît ni Lean ni les IDE.
- **Tests** : 7 tests frontend (états initiaux, déplacement de la surbrillance à la complétion, navigation inter-pages, verdict vert/rouge, réduction/dépliage).

## [Non publié] — Bibliothèque Mathlib (catalogue + projet à la demande)

### Ajouté

- **Page « Bibliothèque »** (nouvelle entrée de navigation, FR/EN) : catalogue curaté de théorèmes Mathlib réels, classés par domaine (algèbre, arithmétique, analyse, logique, ensembles, topologie) et présentés en **accordéon** — énoncé exact, exemple d'utilisation exécutable et description pédagogique bilingue pour chaque théorème.
- **Projet Mathlib à la demande** (`services/lean-bridge/src/mathlib.ts`) : `MathlibProjectManager` crée un projet isolé `mathlib-demo` dans l'espace de travail utilisateur (`LEAN_WORKSPACE_ROOT`, résolu côté Tauri vers `~/.local/share/LeanVisualLab/workspace`, hors du dépôt) — épinglage de la toolchain Mathlib (fetch GitHub), `lake update`, `lake exe cache get`, `lake build` en tâche de fond avec progression dans les journaux ; garde stricte du chemin dans les racines autorisées (`MATHLIB_ROOT_NOT_ALLOWED`, 403), refus de job concurrent (409), erreur honnête sans racine configurée (400).
- **Endpoints `/api/bridge/mathlib/*`** : `GET /mathlib/status` (état, chemin isolé, toolchain, progression, dernière erreur) et `POST /mathlib/setup` (202, derrière le jeton Bearer) ; correction d'un bug réel : `startSetup` étant asynchrone, les erreurs de validation étaient avalées en rejet non géré au lieu de renvoyer 400/403/409.
- **Rapatriement vérifié** : bouton « Rapatrier dans l'éditeur » par théorème — bascule vers l'atelier, ouverture du projet `mathlib-demo` (flux de confiance existant si nécessaire), insertion du `#check` + exemple avec en-tête `import Mathlib` idempotent, puis synchronisation : le vrai Lean + Mathlib vérifie le code (diagnostics réels, aucune invention).
- **Infobulles dédiées** sur tous les contrôles de la bibliothèque (aperçu, statut, chemin isolé, toolchain, accordéon, import) FR/EN.
- **Tests** : frontend (contenu du catalogue, accordéon, désactivation sans Mathlib, appel d'import, erreurs) et bridge (401 sans jeton, statuts `not_created`/`ready`, 403 hors racines autorisées, 400 sans racine — sans lancer de téléchargement).

## [Non publié] — Assistant pédagogique IA (OpenRouter, modèles gratuits)

### Ajouté

- **Client OpenRouter côté bridge** (`services/lean-bridge/src/openRouter.ts`) : liste dynamique des modèles gratuits (`GET /models` filtré sur prix d'entrée/sortie nuls, cache 10 min, repli hors-ligne sur liste statique), garde-fou `:free` (aucun modèle payant n'est jamais appelé), explication pédagogique via `chat/completions` avec prompt système imposant l'honnêteté (l'IA n'explique pas, ne vérifie jamais ; Lean 4 reste la seule autorité formelle).
- **Endpoints `/api/bridge/ai/*`** : `GET /ai/status` (configuré, modèle, liste des modèles gratuits — ne renvoie jamais la clé), `POST /ai/config` (clé + modèle, validation stricte, mémoire du bridge uniquement — jamais écrit sur disque, clé masquée dans les journaux), `POST /ai/explain` (contexte de preuve borné : but, hypothèses, ligne de tactique, question ; retourne une `Explanation` d'origine `ai-proposal`, `isFormalProof: false`).
- **UI Réglages** : section « Assistant pédagogique (IA OpenRouter) » — statut, champ clé (type password), sélecteur du modèle gratuit alimenté par la liste live, sauvegarde ; FR/EN.
- **UI Atelier** : panneau « Assistant pédagogique (IA) » sous l'état de preuve — bouton « Expliquer avec l'IA » (désactivé tant que non configuré), affichage de l'explication toujours accompagné de l'avertissement explicite « Proposition IA — jamais une confirmation formelle ».
- **Onboarding IA** : deux nouvelles étapes de visite guidée (mode manuel et démo automatique) — « Configurer l'assistant IA (OpenRouter) » (ouvre puis referme la modale Paramètres pour montrer la section IA ; texte adapté selon que l'assistant est déjà configuré ou non) et « Assistant pédagogique (IA) » (rôle du panneau, avertissement non-formel, autorité de Lean 4). Ancres `data-tour` ajoutées (bouton Paramètres, section IA de la modale, carte IA) ; FR/EN.
- **Infobulles pédagogiques** : composant `InfoTip` partagé (`packages/ui`, survol + focus clavier, accessible) posé sur tous les champs et contrôles des écrans — accueil (outils elan/lean/lake, règle d'autorité), navigation, atelier (confiance du dossier, toolchain, Mathlib, fichiers, déclarations, inspection externe, modes Edit/View, synchronisation, curseur/version, connexion moteur, onglets d'état et de graphe, zone diagnostics/vérification/journaux), modale Paramètres (langue, thème, bridge, section IA complète) et panneau IA. Environ 60 infobulles FR/EN, pensées pour les lecteurs qui ne maîtrisent pas Lean.
- **Page Documentation** (nouvelle entrée de navigation) : **Glossaire** (24 termes Lean/application, recherche intégrée) et **Encyclopédie Lean** (6 chapitres illustrés par les théorèmes réels du projet démo : premier théorème ligne à ligne, tactiques, arbre de preuve par mvarId, mécanisme de vérification et règle d'autorité, rôle de l'IA, origine des « phases »).
- **Accueil requalifié** : la carte « Fondations posées en phase 0 — toujours actives » devient « Ce que cette application garantit » (sans jargon de phase) ; l'explication historique des phases est déplacée dans l'encyclopédie (chapitre « Pourquoi parle-t-on de phases ? »).
- **Variable d'environnement** : `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` (`.env.example`) pour préconfigurer le bridge au lancement.
- **Tests** : unitaires (filtre des modèles gratuits, extraction des complétions, messages bilingues, règle `isFormalProof: false`), sécurité (401 sans jeton, validation 400, clé jamais renvoyée) et frontend (panneau honnête, réglages).

## [Phase 3] — 2026-12-14

### Ajouté

- **Résolution réelle des dépendances Lean** (`services/lean-bridge`) : les constantes et théorèmes référencés sur les lignes de tactique sont résolus via `textDocument/definition` + `textDocument/hover`, classés (`theorem`, `lemma`, `definition`, `axiom`) avec noms de modules Lean propres, marqués `origin: 'lean-lsp'` ; aucune entrée inventée quand le LSP ne renvoie rien. Affichage « Dépendances Lean résolues » dans le visualiseur.
- **Arbre de buts par `mvarId`/case** (`packages/proof-model`) : `ProofGoalBranch` avec filiation parent-enfant (`parentGoalKey`), index de naissance/fermeture par étape (`bornAtStepIndex`, `closedAtStepIndex`), types d'arêtes typés (`linear`, `branch-spawn`, `branch-continue`, `branch-close`), repli `case:<userName>` et continuité linéaire pour les buts anonymes.
- **Visualiseur d'arbre interactif** : affichage de l'arbre de sous-buts imbriqué dans `ProofTreeGraph` / `ProofFlowVisualizer`, clic sur une branche pour rejoindre son étape et inspecter le but correspondant.
- **Théorème ramifié réel** (`and_intro_demo` dans le projet démo) : `constructor` scinde le but en deux sous-buts frères (`left`/`right`, `mvarId` distincts) fermés par des `exact` successifs, exerçant l'arbre `ProofGoalBranch` contre le vrai moteur Lean 4.
- **Interaction branches complète** : la sélection d'une branche (dans `ProofTreeGraph`) affiche uniquement le but de cette branche avec un libellé dédié, met en évidence ses étapes dans la chronologie linéaire, sélectionne la ligne de tactic correspondante dans l'éditeur (curseur + sélection), et affiche une bannière explicite « but fermé à l'étape N » une fois la branche résolue (désélectionnable).
- **Exploration des dépendances** : chaque dépendance résolue liste les étapes qui la référencent (`stepIndices`, chips `S1, S2…`) et expose la signature réelle renvoyée par le hover Lean (`signatureText`), dépliable au clic ; déduplication multi-étapes par nom canonique.
- **État « non résolu » explicite** : un échec LSP (timeout/transport) produit une entrée `availability: 'unavailable'` honnête (factory `createUnresolvedDependency`, plafonnée à 8) au lieu d'un silence ; une réponse Lean « pas de définition » reste un silence autoritaire, sans entrée inventée.
- **Garde anti-commentaire** : une position sur une ligne de doc-comment (`/-- … -/`, `--`) ne peut plus fuiter son texte dans un libellé de nœud de graphe (repli `L<n>`), avec test de régression contre le vrai moteur.
- **Onboarding** : l'étape « Graphe de preuve » clique désormais aussi une branche après la bascule vers l'arbre (démo automatique state-aware) ; textes FR/EN mis à jour.

### Validé (machine locale, Lean 4.36.0 + Rust/Tauri)

- Typecheck, Prettier, 37 tests unitaires/sécurité/frontend, 3 tests d'intégration contre le vrai LSP (arbre ramifié fidèle : branches `left` fermée à l'étape 1, `right` à l'étape 2, `maxBranchWidth` 2).
- `build:bridge` + build desktop Tauri (installateurs DEB/RPM/AppImage/pacman régénérés).

## [Phase 2] — 2026-12-14

### Ajouté

- **Symboles de document autoritatifs** : `POST /api/bridge/document-symbols` via `textDocument/documentSymbol` (aucune devine syntaxique côté client) ; contour « Déclarations du fichier » dans l'atelier.
- **Inspection de sous-expressions** : `POST /api/bridge/subexpr-info` via Lean RPC `infoToInteractive` (repli `textDocument/hover`) ; arbres `CodeWithInfos` préservés (`diffStatus`, `subexprPos`, `rpcInfo`) sur buts et hypothèses ; fiche au clic/survol d'un terme souligné.
- **Diffs de contexte par étape** (`StepContextDiff`) : hypothèses ajoutées/supprimées et deltas de buts calculés uniquement depuis les instantanés Lean.
- **Graphe d'arbre de preuve** (`ProofTreeGraph`) : bascule chronologie linéaire ↔ graphe ramifié.
- **Visite guidée (onboarding)** : visite contextuelle bilingue FR/EN, ouverture automatique au premier lancement, réouvrable via boussole ; **mode démo automatique** où l'application clique les vrais boutons au rythme lent avec curseur agrandi et attente des changements d'état réels.
- **État de démarrage du service** : état dédié « Démarrage du service… / Starting service… » pendant le boot du bridge Tauri (fin des clignotements « Service indisponible »).
- **Empaquetage Desktop Tauri 2** : bundle `dist-bridge/lean-bridge.cjs` + ressources `phase0-demo` embarqués, repli vers `resource_dir()` en mode packagé ; installateurs DEB / RPM / AppImage / pacman générés.

### Corrigé

- Sélection d'un théorème : but réel affiché immédiatement (parcours des étapes de la chronologie jusqu'à un but disponible) et curseur positionné sur la première tactique.
- Extraction des lignes de tactique : exclusion des signatures et des en-têtes `:= by` seuls.
- Repeuplement des déclarations après indexation LSP (`selectFile` réessaie ~9 s).
- Démarrage de la démo automatique débogué de bout en bout (navigation atelier, ouverture de `Phase0Demo/Basic.lean` et non de l'entrée sans symbole, interrogation de l'état de preuve, anneau de clic à impulsion unique).

## [Phase 1] — 2026-12-14

### Ajouté

- **Chronologie de preuve interactive** (`ProofFlowVisualizer`) : étapes de tactiques avec contrôles de lecture et synchronisation du curseur, vue Hypothèses → But par étape ; mode hors-ligne honnête (exemple statique `implication_demo`, `isFormalProof: false`).
- **Cycle de vie Lean RPC complet** : sessions `$/lean/rpc/connect` avec keep-alive (15 s) et libération explicite ; suivi `$/lean/fileProgress` diffusé en temps réel.
- **Extraction multi-positions** `POST /api/bridge/proof-timeline` (25 positions max) produisant `ProofTimeline`.
- **Workspace trust** : registre et modale d'approbation ; projets externes en lecture seule (`403 PROJECT_NOT_TRUSTED` tant qu'ils ne sont pas approuvés) ; projet de démonstration `trusted-demo`.
- **WebSocket temps réel** (`apps/web`) : diffusion `diagnostics`, `fileProgress`, `sessionChanged`, `log`.
- **Shell Desktop Tauri 2** fonctionnel sur Linux (webview joignant le bridge local).

### Corrigé

- Attente de stabilisation des diagnostics LSP avant résolution de `waitForDiagnostics`.

## [Phase 0] — 2026-12-13

### Ajouté

- Initialisation du monorepo (Vite, React, TypeScript, Tailwind 4, Vitest) et de la fondation Lean Visual Lab.
- **Lean Bridge** (`services/lean-bridge`) : serveur Express + WebSocket autonome (port `43120`), gestion des sessions LSP `lean --server`, API `/api/bridge/*` avec authentification Bearer, contrôle d'origine et confinement de chemins (`LEAN_WORKSPACE_ROOT`).
- Modèle de données de preuve partagé (`packages/proof-model`) et règle d'autorité formelle Lean 4 tracée par origine.
- Projet de démonstration isolé `lean/examples/phase0-demo` (toolchain `v4.14.0`) et spike de récupération d'état de preuve (`npm run spike:proof`).
- Spécifications de phases, modèle de menace et ADR initial.

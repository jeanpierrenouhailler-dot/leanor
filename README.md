<p align="center">
  <img src="docs/assets/brand/logo-wordmark.png" alt="Lean Visual Lab — Les preuves Lean 4, lisibles." width="560" />
</p>

<p align="center">
  <a href="https://github.com/jeanpierrenouhailler-dot/leanor/releases/latest"><img src="https://img.shields.io/badge/version-0.3.2-315feb" alt="Version 0.3.2" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-16a37f" alt="Licence MIT" /></a>
  <img src="https://img.shields.io/badge/Lean-4-7c3aed" alt="Lean 4" />
  <img src="https://img.shields.io/badge/Tauri-2-f59e0b" alt="Tauri 2" />
  <img src="https://img.shields.io/badge/React-TypeScript-61dafb" alt="React et TypeScript" />
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A5%2022-339933" alt="Node.js 22 ou plus" />
  <img src="https://img.shields.io/badge/Debian%2FUbuntu-.deb-a81d33" alt="Paquet Debian et Ubuntu" />
</p>

<p align="center">
  <a href="https://leanor.swinux.ch"><b>🌐 Site</b></a> ·
  <a href="https://www.youtube.com/watch?v=CS5uGDH4ggM"><b>🎬 Tutoriel vidéo</b></a> ·
  <a href="https://github.com/jeanpierrenouhailler-dot/leanor/releases/latest"><b>📦 Télécharger</b></a> ·
  <a href="#-démarrage-rapide"><b>🚀 Démarrer</b></a> ·
  <a href="CHANGELOG.md"><b>📝 Changements</b></a>
</p>

# 🧪 Lean Visual Lab

Une application pour **explorer et comprendre** les preuves formelles écrites en **Lean 4**. Elle montre leur chronologie, leur arbre de buts, leurs dépendances et les étapes de leur validation.

> [!IMPORTANT]
> 🛡️ **Lean 4 est le seul juge.** L'application ne simule jamais une vérification formelle. Elle sépare toujours ce que Lean 4 a répondu, ce qui en est déduit, les exemples statiques et les propositions de l'IA.

<p align="center">
  <img src="docs/assets/screenshots/05-cockpit.jpg" alt="Le cockpit de preuve de l'Explorateur : verdict, pipeline de validation, évolution des objectifs et répartition des tactiques, d'après les réponses de Lean." width="900" />
  <br />
  <sub>Le cockpit de preuve, sur la déclaration <code>or_comm_and_demo</code> du projet de démonstration, connecté au vrai Lean 4.</sub>
</p>

Le dépôt comprend aussi la vitrine **LEANOR**, publiée sur **<https://leanor.swinux.ch>** ; son audit, son identité graphique, sa structure et sa validation sont documentés dans [`reports/landing-page/`](reports/landing-page/). Elle ne remplace ni l'application web ni l'entrée utilisée par Tauri.

---

## 📑 Sommaire

- [📸 Aperçu](#-aperçu)
- [📍 État du projet](#-état-du-projet)
- [🆕 Nouveautés de la 0.3.2](#-nouveautés-de-la-032)
- [✨ Fonctionnalités](#-fonctionnalités)
  - [📊 Cockpit de preuve](#-cockpit-de-preuve)
  - [🎨 Interface](#-interface)
- [🚀 Démarrage rapide](#-démarrage-rapide)
- [🧰 Prérequis](#-prérequis)
- [⚙️ Installation et configuration](#️-installation-et-configuration)
- [🤖 Assistant pédagogique IA](#-assistant-pédagogique-ia-openrouter-gratuit)
- [🌐 Lancement Web](#-lancement-web)
- [🪟 Landing page](#-landing-page)
- [🖥️ Application de bureau](#️-application-de-bureau-debianubuntu)
- [📐 Projet Lean de démonstration](#-projet-lean-de-démonstration)
- [📚 Exemples Mathlib](#-exemples-mathlib)
  - [🔎 Chercher dans tout Mathlib](#-chercher-dans-tout-mathlib)
  - [🔤 Index alphabétique des théorèmes](#-index-alphabétique-des-théorèmes)
  - [🧩 Chercher par forme d'énoncé](#-chercher-par-forme-dénoncé-avec-lean)
- [🎓 Les Fondamentaux de Lean](#-les-fondamentaux-de-lean)
- [✅ Tests et vérifications](#-tests-et-vérifications)
- [⚠️ Limitations connues](#️-limitations-connues)
- [🛠️ Dépannage](#️-dépannage)
- [📖 Documentation du projet](#-documentation-du-projet)

---

## 📸 Aperçu

> 🎬 **Tutoriel vidéo (10 min, en français, sous-titré)** : [regarder sur YouTube](https://www.youtube.com/watch?v=CS5uGDH4ggM). Du projet de démonstration jusqu'au cockpit de validation, avec le vrai moteur Lean 4.

Toutes les captures viennent de l'application, connectée à Lean 4 sur le projet de démonstration `phase0-demo`.

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/assets/screenshots/02-atelier.jpg" alt="Espace de travail : projet et fichiers, code Lean, état de preuve avec hypothèses et but à démontrer." />
      <p>🛠️ <b>Espace de travail</b><br /><sub>Projet, code synchronisé avec Lean, hypothèses et but courant lus dans l'InfoView.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/assets/screenshots/03-chronologie.jpg" alt="Chronologie jouable des tactiques, avec le nombre de buts après chaque étape." />
      <p>🎞️ <b>Chronologie</b><br /><sub>Les tactiques dans l'ordre du fichier, avec les buts avant et après chacune.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/assets/screenshots/04-arbre-des-buts.jpg" alt="Arbre de preuve : branches de sous-buts identifiées par mvarId et fermées par Lean." />
      <p>🌳 <b>Arbre des buts</b><br /><sub>Les branches créées par <code>cases</code> et <code>constructor</code>, suivies par <code>mvarId</code>.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/assets/screenshots/07-cockpit-sombre.jpg" alt="Cockpit de preuve en thème sombre." />
      <p>🌙 <b>Thème sombre</b><br /><sub>Le cockpit de l'Explorateur, en sombre comme en clair.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/assets/screenshots/06-fondamentaux.jpg" alt="Page Fondamentaux : tutoriel écrit progressif, exemples vérifiés par Lean." />
      <p>🎓 <b>Fondamentaux</b><br /><sub>Un tutoriel écrit, dont chaque exemple a été vérifié par Lean.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/assets/screenshots/01-accueil.jpg" alt="Page d'accueil : ouvrir le projet de démonstration ou créer un projet." />
      <p>🏠 <b>Accueil</b><br /><sub>Ouvrir l'exemple fourni ou créer un projet Lean, avec ou sans Mathlib.</sub></p>
    </td>
  </tr>
</table>

---

## 📍 État du projet

| Étape                                      | Contenu                                                                                                                                                                                                                                                                                              | État |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--: |
| 🧱 **Phase 0** — Fondation                 | Bridge Lean (`services/lean-bridge`), serveur Express + WebSocket, démonstrateur web                                                                                                                                                                                                                 |  ✅  |
| 🎞️ **Phase 1** — Visualisation & confiance | `ProofFlowVisualizer` (chronologie jouable), cycle RPC complet, suivi `fileProgress`, projets externes en lecture seule avec approbation explicite                                                                                                                                                   |  ✅  |
| 🌳 **Phase 2** — Arbres & sous-expressions | Symboles `documentSymbol`, inspection RPC `infoToInteractive` (repli `hover`), diffs de contexte, graphe ramifié `ProofTreeGraph`, visite guidée                                                                                                                                                     |  ✅  |
| 🔗 **Phase 3** — Dépendances & `mvarId`    | Dépendances réelles (`definition` + `hover`), arbre de buts par `mvarId`/case, branches interactives, état « non résolu » explicite                                                                                                                                                                  |  ✅  |
| 🎓 **Après la phase 3**                    | Assistant IA OpenRouter (`:free`), Bibliothèque Mathlib, parcours guidé, exemples progressifs, niveaux d'affichage, durcissement de sécurité                                                                                                                                                         |  ✅  |
| 🗺️ **Explorateur de validation** — v0.2.0  | Carte de ce que Lean a observé (théorème, fichier, projet), dépendances, axiomes, étapes jusqu'au noyau, exports, comparaison de versions, explications IA, widgets `ProofWidgets4`                                                                                                                  |  ✅  |
| 📊 **Cockpit de preuve** — v0.3.0          | Vue graphique de synthèse dans l'Explorateur : verdict, pipeline, objectifs, tactiques, dépendances, chronologie gardée d'une session à l'autre, cockpit du projet entier, export JSON et Markdown                                                                                                   |  ✅  |
| 🆕 **Aussi dans la 0.3.0**                 | Création de projet (avec ou sans Mathlib, ou en partageant celui de `mathlib-demo`), nouveau fichier, parcours guidé masqué par défaut, `Catalogue.lean`, menu **Guides**, aide contextuelle, recherche dans tout Mathlib, `#find`, index alphabétique, tutoriel **Fondamentaux**, finition visuelle |  ✅  |

📦 Dernière version publiée : [v0.3.2](https://github.com/jeanpierrenouhailler-dot/leanor/releases/tag/v0.3.2) (Debian amd64, SHA-256 `ac1e42e387d56ee2379518530c06af6e23daaa055173172aeb2db4fd8e235d93`). Le paquet et son fichier de vérification sont joints à la release ; installation en une commande : `curl -fsSL https://leanor.swinux.ch/install.sh | sh`.
🧭 La liste complète de ce qui a été fait et de ce qui reste à faire se trouve dans [`CONTEXT.md`](CONTEXT.md). L'historique des versions est dans [`CHANGELOG.md`](CHANGELOG.md).

---

## 🆕 Nouveautés de la 0.3.2

- 🎨 **Un logo** : un L qui se lit aussi comme le symbole ⊢ (« prouve »), avec un but ouvert (bleu) et un but fermé (vert). Il sert d'icône à l'application de bureau, de favicon, et apparaît dans l'en-tête ; les fichiers sont dans [`docs/assets/brand/`](docs/assets/brand/).
- 🔄 **Mises à jour sans GitHub CLI** : le dépôt étant public, l'application lit la dernière release sur l'API publique de GitHub, sur le web comme sur le bureau.
- ⚡ **Installation en une commande** : `curl -fsSL https://leanor.swinux.ch/install.sh | sh` télécharge, vérifie (SHA-256) et installe le paquet ; macOS et Windows sont déjà reconnus, pour leurs futurs paquets.
- 🌐 **Vitrine en ligne** : <https://leanor.swinux.ch>, avec le tutoriel vidéo, ses chapitres et une section « Installer ».
- 🎬 **Tutoriel vidéo** en français, sous-titré, avec son scénario et ses sous-titres dans [`video/`](video/).
- 📸 **README illustré** : captures réelles de l'application.

---

## 🆕 Nouveautés de la 0.3.1

- **Mises à jour de l’application** : Lean Visual Lab vérifie au lancement la dernière release publiée. Si une version plus récente existe, un bandeau l’indique ; les paramètres permettent aussi de relancer la vérification.
- **Téléchargement Debian/Ubuntu** : le bouton ouvre la page officielle des releases GitHub. Téléchargez le paquet `.deb` et son fichier `.sha256`, vérifiez-le avec `sha256sum -c`, puis installez-le avec `sudo apt install ./Lean.Visual.Lab_<version>_amd64.deb`.
- **Vitrine LEANOR** : page de présentation responsive, construite séparément de l’application ; voir [`apps/landing/`](apps/landing/) et les documents de conception dans [`reports/landing-page/`](reports/landing-page/).

---

## 🆕 Nouveautés de la 0.3.0

|     | Nouveauté                                                                                   | Où la trouver                          |
| :-: | ------------------------------------------------------------------------------------------- | -------------------------------------- |
| 📊  | **Cockpit de preuve** : verdict, pipeline, objectifs, tactiques, dépendances, chronologie   | Explorateur › **Cockpit**              |
| 🕓  | **Chronologie gardée** d'une session à l'autre                                              | Cockpit › Chronologie                  |
| 🗂️  | **Cockpit du projet entier**                                                                | Cockpit › **Tout le projet**           |
| 💾  | **Export du cockpit** en JSON ou en Markdown                                                | Cockpit › **Exporter**                 |
| 🆕  | **Créer un projet**, avec ou sans Mathlib, ou en partageant celui de `mathlib-demo`         | Accueil                                |
| 📄  | **Nouveau fichier** dans un projet approuvé                                                 | Espace de travail › Fichiers du projet |
| 🟠  | **Modifications non enregistrées** signalées, confirmation avant de les perdre              | Espace de travail                      |
| 🔎  | **Recherche dans tout Mathlib**, **index alphabétique**, **recherche par forme** (`#find`)  | Bibliothèque                           |
| 🎓  | **Tutoriel « Les Fondamentaux de Lean »**                                                   | Menu **Fondamentaux**                  |
| 🧭  | **Guides** et **aide contextuelle** sur chaque écran                                        | Menu **Guides**, bouton ❓             |
| 🛡️  | **Noyau plus strict** : import compilé sans le noyau refusé, options du lakefile appliquées | Explorateur                            |
| 🎨  | **Finition visuelle** : rien ne déborde sur mobile, pluriels, traductions, thème sombre     | Partout                                |

Le détail est dans [`CHANGELOG.md`](CHANGELOG.md).

---

## ✨ Fonctionnalités

### 🔌 Lean 4 en direct

- **Vrai moteur Lean 4** : une session LSP (`lean --server`) pilotée par le bridge Node. L'état de preuve vient de Lean (`$/lean/plainGoal`, RPC `Lean.Widget`).
- **Contour du document** : les théorèmes et définitions sont listés par `documentSymbol`. Ils ne sont jamais devinés par l'interface.
- **Verdict visuel** : un badge vert ou rouge à côté de l'éditeur. Il n'annonce « Vérifié par Lean 4 » qu'une fois que Lean a traité la version exacte du document.

### 🎞️ Comprendre une preuve

- **Chronologie interactive** : les étapes de tactiques avec lecture/pause, le curseur synchronisé et les différences d'hypothèses et de buts entre étapes.
- **Graphe d'arbre de preuve** : vue linéaire ou ramifiée, branches identifiées par `mvarId`. Un clic sur une branche montre son but.
- **Inspection de sous-expressions** : le type, la forme explicite et la documentation d'un terme, renvoyés par Lean (RPC ou `hover`).

### 🗺️ Explorateur de validation

- 🧩 **Carte d'un théorème** : buts, tactiques, branches et verdict, avec la provenance de chaque relation. Ce que Lean ne rapporte pas est marqué « non observable ».
- 🔗 **Dépendances et axiomes** : analyse à la demande, regroupée par fichier, bibliothèque et module.
- 🏁 **Étapes de la validation** : de la lecture des imports jusqu'au noyau, avec les messages de Lean.
- 🗂️ **Cartes du projet et de ses fichiers** : navigation Projet › Fichier › Élément.
- 🔎 **Se repérer** : recherche, filtres, mini-carte, niveaux Découverte / Intermédiaire / Expert.
- 💾 **Exporter et comparer** : exports SVG, PNG et JSON, et comparaison avec les versions précédentes, conservées après la fermeture.
- 🤖 **Explication d'un élément par l'IA**, toujours marquée « Proposition d'IA ».
- 📊 **Cockpit de preuve** : une vue graphique de synthèse ([détails](#-cockpit-de-preuve)).
- 📄 [Spécification complète](docs/specifications/VALIDATION_FLOW_MAP.md).

### 📊 Cockpit de preuve

Dans l'**Explorateur**, le sélecteur **« Cockpit / Cartes détaillées »** (sous le titre) affiche le cockpit. Le choix est mémorisé ; les cartes détaillées restent la présentation par défaut.

> [!IMPORTANT]
> 🛡️ Tout vient des réponses de Lean déjà reçues. Une donnée absente s'affiche « non analysé » ou « non observable », jamais 0. Le **vert** est réservé à ce que le noyau a confirmé.

#### 🎯 Cette déclaration

|     | Panneau                       | Ce qu'il montre                                                                                 |
| :-: | ----------------------------- | ----------------------------------------------------------------------------------------------- |
| ✅  | **Verdict**                   | « Validé par le noyau », « Accepté, noyau non confirmé », « Erreur », « En cours », « Périmé »… |
| 🏁  | **Pipeline de validation**    | 7 étapes et 8 états, avec le détail et les messages de Lean de chaque étape                     |
| 📉  | **Évolution des objectifs**   | les objectifs avant et après chaque tactique, dans l'ordre du texte, les divisions de la preuve |
| 🧮  | **Répartition des tactiques** | par mot-clé, par résultat et par effet                                                          |
| 🔗  | **Dépendances**               | graphe radial des dépendances directes, par module, et axiomes atteints                         |
| 🕓  | **Chronologie**               | ce que l'application a vu, séparé de ce qu'elle lit dans la réponse finale de Lean              |
| 🧾  | **Synthèse**                  | chaque chiffre dit sa portée : projet, fichier ou déclaration                                   |

Chaque élément mène à la carte détaillée, au code ou à l'atelier (Proof Tree, Proof Timeline).

#### 🕓 Chronologie gardée d'une session à l'autre

- 💾 Les événements **observés** sont enregistrés sur l'ordinateur : au plus 40 déclarations et 100 événements par déclaration.
- 📅 Après une relance, chaque session précédente s'affiche à part, sous un titre daté, avant « Cette session ».
- 🧹 Le bouton **« Effacer l'historique de cette déclaration »** les oublie.

#### 🗂️ Tout le projet

Le sélecteur **« Cette déclaration / Tout le projet »** ouvre le cockpit du projet :

- 📁 les fichiers, les imports entre fichiers, les en-têtes en erreur, les modules introuvables et la profondeur des imports, tels que Lean les lit ;
- 🧮 les déclarations des fichiers analysés **dans cette session** : acceptées, avertissements, erreurs, en cours, non vérifiées ;
- 🕰️ une analyse d'une session précédente est montrée dans le tableau des fichiers, datée, **sans être comptée** ;
- 📌 la liste des déclarations suivies ; chaque fichier et chaque déclaration ouvre son cockpit.

> [!TIP]
> Les chiffres d'un fichier n'apparaissent qu'après l'avoir analysé : ouvrez-le dans l'Explorateur, puis **« Analyser le fichier »**.

#### 💾 Exporter

Le bouton **Exporter** enregistre le cockpit d'une déclaration ou du projet :

- 🧩 en **JSON** (schéma `lean-visual-lab/cockpit@1`, qui sépare cette session des précédentes) ;
- 📝 ou en **rapport Markdown** lisible.

Le fichier s'appelle `cockpit-<nom>-AAAAMMJJ-HHMM.json` ou `.md`. Rien n'est envoyé. [Rapport de la phase 6](docs/reports/PROOF_ANALYTICS_PHASE_6.md).

### 🎨 Interface

- 🌗 Thèmes **clair** et **sombre** ; les barres de défilement et les listes suivent le thème.
- 🌍 **Français** et **anglais** partout ; les textes comptés s'accordent (« 0 erreur », « 2 tactiques », « 1 objectif initial »).
- 📱 Rien ne déborde en largeur, du mobile (375 px) au bureau ; entre 1024 et 1280 px, l'espace de travail passe sur deux colonnes.
- ℹ️ La barre d'état affiche la version courte de Lean (« Lean 4.37.1 »), la version complète au survol.
- 🖼️ [Rapport de la finition visuelle](docs/reports/VISUAL_FINISH_PHASE_5_1.md), avec captures avant / après.

### 🧩 Widgets Lean

Le contenu HTML et SVG de `ProofWidgets4` (`#html`, `HtmlDisplay`, panneaux de preuve) s'affiche à la ligne du curseur, **sans exécuter de JavaScript** ([spécification](docs/specifications/LEAN_WIDGETS.md)).

### 🎓 Apprendre

- 🎓 **Les Fondamentaux de Lean** (menu **Fondamentaux**) : un tutoriel écrit progressif en 9 chapitres, de l'installation aux preuves par récurrence et à Mathlib, avec 33 exemples résolus, 10 exercices corrigés et 11 erreurs fréquentes expliquées. Chaque réponse de Lean et chaque état de preuve affichés ont été produits par Lean lui-même ; voir [Les Fondamentaux de Lean](#-les-fondamentaux-de-lean).
- 🧭 **Parcours guidé** : un panneau d'aide en 6 étapes, déplaçable, avec surbrillance en direct et retour en arrière. Il est **masqué par défaut** ; on l'affiche dans **Paramètres → Parcours guidé**.
- 🗺️ **Visite guidée** avec mode démo automatique (bouton boussole).
- ❓ **Aide contextuelle sur chaque écran** : à la première visite d'un écran (Accueil, Espace de travail, Explorateur, Documentation, Fondamentaux, Bibliothèque, Guides), une petite carte propose de le découvrir en 3 à 7 étapes. Chaque étape met en évidence un élément réel de la page ; un élément pas encore affiché (Lean non connecté, Mathlib non prêt…) est signalé comme tel. Le bouton **« Aide de cet écran »** (point d'interrogation dans la barre d'outils) la relance à tout moment ; **Paramètres → Aide à la première visite d'un écran** permet de la désactiver ou de la reproposer partout.
- 📖 **Documentation intégrée** : glossaire de 63 termes (les liens du tutoriel y mènent) et encyclopédie Lean en 6 chapitres.
- 💬 **Infobulles bilingues** (FR/EN) sur chaque contrôle.
- 🎚️ **Trois niveaux d'affichage** : Découverte, Intermédiaire, Expert.

### 📚 Bibliothèque Mathlib

- 🗂️ Un catalogue de 18 théorèmes réels de Mathlib, classés par domaine.
- 📦 Le projet isolé `mathlib-demo` est créé à la demande dans `LEAN_WORKSPACE_ROOT`.
- ✨ **Exemples prêts à l'emploi** : le projet contient `MathlibDemo/Catalogue.lean`, avec les 18 théorèmes. Le bouton **« Ouvrir les exemples »** l'ouvre directement ([détails](#-exemples-mathlib)).
- 🔎 **Recherche dans tout Mathlib** : une fois le projet préparé, toute la bibliothèque est sur l'ordinateur (environ 245 000 déclarations, dont près de 190 000 théorèmes et lemmes). On y cherche par nom ou par mots anglais, on lit la source d'un théorème, puis **« Rapatrier dans l'éditeur »** ajoute son `#check` au fichier ouvert : c'est Lean qui confirme qu'il existe ([détails](#-chercher-dans-tout-mathlib)).
- 🔤 **Index alphabétique des théorèmes** : les 192 589 théorèmes de Mathlib, rangés par lettre puis par sujet, à parcourir sans rien taper (P → Prime → `Nat.Prime.two_le`…) ([détails](#-index-alphabétique-des-théorèmes)).
- 🧩 **Recherche par forme d'énoncé** : avec une session Lean connectée sur `mathlib-demo`, Lean lui-même cherche les théorèmes dont la conclusion a une forme donnée (`_ + _ = _ + _`), avec la commande `#find` de Mathlib ([détails](#-chercher-par-forme-dénoncé-avec-lean)).

> [!NOTE]
> 📍 Dans la page, les trois outils se suivent dans cet ordre, sous le cadre du projet `mathlib-demo` : recherche, index alphabétique, recherche par forme. Tant que Mathlib n'est pas préparé, chacun l'indique au lieu de chercher.

### 🧭 Guides

Le menu **Guides** explique comment préparer un cas complexe avant que Lean puisse vérifier quoi que ce soit. Le premier guide prend un exemple réel : une preuve du dernier théorème de Fermat issue d'un grand projet externe ([`oai-math-revised`](https://github.com/mathcommunity/oai-math-revised/blob/main/lean/OAI/NumberTheory/Beal/FermatLastTheorem.lean)), qui la déduit de la conjecture de Beal. Le guide comporte :

- 📋 ce que l'exemple demande : Lean v4.34.1, Mathlib à un commit précis, 655 fichiers à compiler ;
- 🪜 9 étapes, de l'évaluation au clone partiel, à la compilation, à `#print axioms`, au contrôle `comparator` et à l'Explorateur, avec des commandes à copier ;
- 🔍 une grille pour lire le résultat (`sorryAx`, axiome ajouté, `native_decide`…).

> [!NOTE]
> C'est une documentation : l'application ne télécharge ni ne compile rien. Le guide n'a pas été exécuté et le signale en tête de page.

### 🗃️ Projets

- 📋 Liste filtrable de tous les projets de `LEAN_WORKSPACE_ROOT`.
- 🆕 **Créer un projet** (Accueil), dans `~/.local/share/LeanVisualLab/workspace` pour l'application de bureau, de trois façons :
  - **Partager le Mathlib de `mathlib-demo`** (choix par défaut dès que Mathlib est préparé dans la Bibliothèque) : rien n'est téléchargé, le projet ne prend que quelques Mo. Il déclare les paquets de `mathlib-demo` comme dépendances locales et suit donc sa version de Mathlib ; il ne fonctionne plus si `mathlib-demo` est supprimé. Lake vérifie d'abord, sans rien compiler, que ce Mathlib est à jour (`lake build --no-build Mathlib`), et la création s'arrête si Lake tentait de le recompiler.
  - **Avec sa propre copie de Mathlib** : `lake new <nom> math`, environ 0,5 Go d'archives à télécharger (moins si elles sont déjà dans `~/.cache/mathlib` pour la même version) et environ 8 Go sur le disque une fois décompressées. Chaque projet de ce type a sa propre copie.
  - **Sans Mathlib** : `lake new <nom> lib`, rien n'est téléchargé.

  La commande, le dossier, la taille et l'espace libre s'affichent avant le lancement. Ensuite viennent les étapes en cours et un bouton « Arrêter ». Le projet doit ensuite être approuvé dans l'Espace de travail.

- 📄 **Nouveau fichier** (Espace de travail › Fichiers du projet) : un fichier `.lean` dans un dossier existant d'un projet approuvé. Il commence par `import Mathlib` si le projet dépend de Mathlib. Il n'est jamais créé par-dessus un fichier existant, ni dans le projet de démonstration. Il s'ouvre aussitôt : les théorèmes rapatriés de la Bibliothèque y arrivent.
- 💾 Enregistrement du fichier courant (projets utilisateur approuvés), renommage et suppression avec confirmation.
- 🟠 **« Non enregistré »** : tant que le texte de l'éditeur diffère du fichier sur le disque, une pastille l'indique près de « Enregistrer » et dans l'éditeur, un point orange marque le fichier dans la liste, et la ligne sous l'éditeur dit « Non enregistré » ou « Enregistré ». Après « Enregistrer », la taille du fichier se met à jour dans la liste.
- ❓ **Rien ne se perd sans prévenir** : ouvrir un autre fichier ou un autre projet, fermer ou renommer le projet, recharger le fichier, ou fermer la fenêtre de l'application demande d'abord « Enregistrer et continuer », « Continuer sans enregistrer » ou « Annuler ».

> [!IMPORTANT]
> 💾 **Synchroniser n'est pas enregistrer.** « Rapatrier dans l'éditeur » ajoute le théorème au texte de l'éditeur, et « Synchroniser avec Lean » le fait vérifier par Lean : aucun des deux n'écrit sur le disque. Seul **« Enregistrer »** écrit le fichier ; un message le rappelle après chaque rapatriement.

- 🔒 **Ouverture non destructive** : le projet de démonstration est protégé (`trusted-demo`) ; les projets externes s'ouvrent en lecture seule, et une approbation explicite est demandée avant toute session ou écriture.

### 🖥️ Application de bureau

Une application **Tauri 2** publiée en paquet Debian/Ubuntu, avec son bridge et le projet de démonstration. Tauri sait aussi produire RPM, AppImage et pacman.

---

## 🚀 Démarrage rapide

```bash
npm install
cp .env.example .env
npm run dev
```

Puis ouvrir <http://localhost:3000>. Dans l'atelier : **Connecter Lean** démarre le moteur, puis **Synchroniser avec Lean** lui envoie le fichier ouvert. Les déclarations et le verdict apparaissent ensuite.

---

## 🧰 Prérequis

| Outil                         | Version           | Usage                                                        |
| ----------------------------- | ----------------- | ------------------------------------------------------------ |
| 🟢 **Node.js** / **npm**      | `>= 22` / `>= 10` | Interface et bridge (ou `pnpm` via `corepack`)               |
| 🟣 **Lean 4 / Elan / Lake**   | via elan          | Facultatif pour l'interface, **indispensable** pour vérifier |
| 🦀 **Rust / Cargo + WebView** | stable            | Seulement pour compiler l'application de bureau Tauri 2      |

> [!NOTE]
> 💽 **Espace et mémoire** (mesurés sous Debian 13) : paquet `.deb` 4 Mo (15 Mo installé), une toolchain Lean environ 3,3 Go, le projet `mathlib-demo` environ 8,1 Go (dont Mathlib 7,3 Go). Lean utilise environ 300 Mo de mémoire pour un fichier simple et environ 4,4 Go au pic pour un fichier qui importe Mathlib ; la recherche par forme d'énoncé monte à environ 8 Go.

### 🟣 Installer Lean 4 (Elan)

```bash
curl https://elan.lean-lang.org/elan-init.sh -sSf | sh
```

```bash
source "$HOME/.elan/env" && elan --version && lean --version && lake --version
```

---

## ⚙️ Installation et configuration

```bash
npm install
```

```bash
cp .env.example .env
```

Variables disponibles dans `.env` :

| Variable                      | Rôle                                                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- |
| `LEAN_BRIDGE_HOST`            | Adresse de boucle locale (par défaut `127.0.0.1`)                                                       |
| `LEAN_BRIDGE_PORT`            | Port du bridge autonome (`43120`)                                                                       |
| `LEAN_WORKSPACE_ROOT`         | Dossier supplémentaire autorisé pour vos projets Lean (par défaut, seul `lean/examples` est accessible) |
| `LEAN_BRIDGE_ALLOWED_ORIGINS` | Origines HTTP supplémentaires autorisées                                                                |
| `OPENROUTER_API_KEY`          | Clé de l'assistant pédagogique IA (facultatif)                                                          |
| `OPENROUTER_MODEL`            | Modèle gratuit OpenRouter (`:free`) à utiliser                                                          |

---

## 🤖 Assistant pédagogique IA (OpenRouter, gratuit)

L'assistant explique les buts, hypothèses et tactiques à partir des données **réellement renvoyées par Lean 4**, mais **ne vérifie jamais rien**.

- 🏷️ Chaque réponse est marquée `origin: 'ai-proposal'`, `isFormalProof: false`, et affichée avec un avertissement.
- 💸 Seuls les modèles gratuits (ids `:free`, prix nuls) sont proposés ; la liste est récupérée en direct.
- 🔑 La clé n'est jamais écrite sur disque ni renvoyée par l'API.

⚙️ Configuration : **Paramètres → « Assistant pédagogique (IA OpenRouter) »** (clé + modèle), ou `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` dans `.env`.

---

## 🌐 Lancement Web

Le serveur Express (avec `/api/bridge` et le WebSocket) et Vite écoutent sur le port `3000` :

```bash
npm run dev
```

> [!TIP]
> 📚 Pour que la **Bibliothèque** trouve un projet `mathlib-demo` déjà préparé par l'application de bureau, lancez le serveur web avec le même dossier :
>
> ```bash
> LEAN_WORKSPACE_ROOT=$HOME/.local/share/LeanVisualLab/workspace npm run dev
> ```

Build de production :

```bash
npm run build
```

```bash
npm run build:bridge   # bundle autonome du bridge : dist-bridge/lean-bridge.cjs
```

---

## 🪟 Landing page

La vitrine LEANOR est une app Vite/React séparée, construite à partir de captures réelles de Lean Visual Lab. Pour la lancer localement :

```bash
npm run landing:dev
```

Ouvrir <http://localhost:5174>. Le build autonome s'écrit dans `dist-landing/` et ne touche pas à `dist/`, utilisé par l'application et son emballage Tauri :

```bash
npm run landing:build
npm run landing:preview  # aperçu local du build sur http://localhost:4174
```

🌐 La vitrine est publiée sur Cloudflare Pages (projet `leanor`) : **<https://leanor.swinux.ch>** (l'adresse d'origine <https://leanor.pages.dev> reste active). Pour la republier après une modification (une connexion `npx wrangler login` suffit, une fois par machine) :

```bash
npm run landing:deploy
```

---

## 🖥️ Application de bureau (Debian/Ubuntu)

### ⚡ Installation en une commande

```bash
curl -fsSL https://leanor.swinux.ch/install.sh | sh
```

Le script [`install.sh`](apps/landing/public/install.sh) (servi par la vitrine) reconnaît le système, télécharge le paquet de la dernière release GitHub, **vérifie son empreinte SHA-256** puis l'installe avec `apt` (votre mot de passe `sudo` est demandé). Il signale ensuite si Node.js ou Lean 4 (Elan) manquent.

| Système                  | État                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------- |
| 🐧 Debian / Ubuntu amd64 | ✅ Disponible (`.deb`)                                                                |
| 🍎 macOS                 | 🔜 Reconnu par le script ; paquet à venir                                             |
| 🪟 Windows               | 🔜 Reconnu dans Git Bash ; paquet à venir (sous WSL, le script agit comme sur Ubuntu) |

Options, à placer devant `sh` : `LEANOR_VERSION=v0.3.2` pour une version précise, `LEANOR_DRY_RUN=1` pour tout simuler sans rien installer.

> [!TIP]
> 🧩 Pour ajouter un système, il suffit de joindre son paquet et son `.sha256` à la release, puis d'ajouter une ligne dans la fonction `asset_name` du script : la commande reste la même pour tout le monde.

### 📦 Installer le paquet à la main

Téléchargez `Lean.Visual.Lab_0.3.2_amd64.deb` et son fichier `.sha256` depuis la [page de la dernière version publiée](https://github.com/jeanpierrenouhailler-dot/leanor/releases/latest), puis vérifiez et installez le paquet :

```bash
sha256sum -c Lean.Visual.Lab_0.3.2_amd64.deb.sha256
sudo apt install ./Lean.Visual.Lab_0.3.2_amd64.deb
```

- ▶️ L'application se lance depuis le menu ou avec `lean-visual-lab-desktop`.
- 🔄 Le bandeau annonce les nouvelles versions ; le bouton **Ouvrir les téléchargements** mène à la page officielle. Les paramètres proposent aussi une vérification manuelle et indiquent comment installer le `.deb`.
- 📦 Pour remplacer une version locale ayant le même numéro, ajoutez `--reinstall` à la commande `apt`.
- 🧩 Elle a besoin de **Node.js** pour son service et de **Lean 4** (elan) pour vérifier les preuves.
- 🔎 La vérification automatique des mises à jour lit l'API publique de GitHub (dernière release du dépôt public), sans compte ni GitHub CLI. Hors connexion, la page des releases reste ouvrable manuellement.
- 📁 Les projets Mathlib sont créés dans `~/.local/share/LeanVisualLab/workspace`.

La release est créée manuellement avec GitHub CLI après le build local ; aucun runner GitHub Actions n'est nécessaire.

### 🏗️ Compiler l'application

Il faut Rust (`rustc`, `cargo`) et les bibliothèques WebView du système (voir [`apps/desktop/README.md`](apps/desktop/README.md)) :

```bash
npm --workspace=@lvl/desktop run dev     # développement
```

```bash
npm --prefix apps/desktop run build      # installateurs (bundle Tauri activé)
```

Pour ne produire que le paquet Debian, sans réseau (la commande lance elle-même `npm run build` et `npm run build:bridge`) :

```bash
cd apps/desktop && node ../../node_modules/.bun/@tauri-apps+cli@2.13.1/node_modules/@tauri-apps/cli/tauri.js build --bundles deb -- --offline --locked
```

Le paquet est produit dans `apps/desktop/src-tauri/target/release/bundle/deb/`.

> [!TIP]
> 🧪 Pour essayer un paquet local par-dessus une version déjà installée de même numéro :
>
> ```bash
> sudo apt install --reinstall "./apps/desktop/src-tauri/target/release/bundle/deb/Lean.Visual.Lab_0.3.2+<commit>_amd64.deb"
> ```
>
> Le paquet produit s'appelle `Lean Visual Lab_0.3.2_amd64.deb` (avec des espaces) ; on le copie sous `Lean.Visual.Lab_<version>+<commit>_amd64.deb` pour reconnaître le commit qu'il contient.

> [!NOTE]
> Une fois installée, l'application lance `node <resource_dir>/lean-bridge.cjs` (bridge et projet `phase0-demo` embarqués), même sur un ordinateur qui contient aussi le dépôt. `LEAN_VISUAL_LAB_ROOT` lui fait utiliser les sources. Une compilation de développement utilise les sources du dépôt avec `node --import tsx`.

---

## 📐 Projet Lean de démonstration

Le projet isolé `lean/examples/phase0-demo` (statut `trusted-demo`, Lean `v4.14.0`) contient :

- 📘 `Phase0Demo/Basic.lean` : les théorèmes pédagogiques ;
- 📗 `Phase0Demo/ProgressiveExamples.lean` : 4 exemples progressifs (arithmétique, branchement, quantificateurs, récurrence).

```bash
cd lean/examples/phase0-demo && lake build
```

Pour essayer la récupération de l'état de preuve avec un moteur Lean installé :

```bash
npm run spike:proof
```

---

## 🎓 Les Fondamentaux de Lean

Le menu **Fondamentaux** est un tutoriel écrit progressif (« interactive written tutorial with worked examples ») pour apprendre Lean 4 et Mathlib 4 : public, prérequis, durée (environ 10 h), objectifs de chaque chapitre, licence MIT. Il comprend un mode **pas à pas** qui affiche le but avant chaque ligne d'une preuve, des indices et des corrigés détaillés, un suivi des exercices réussis (mémorisé dans le navigateur) et des liens vers le glossaire.

Les exemples sont dans `packages/i18n/src/learnExamples.ts`. Les réponses de Lean affichées (`packages/i18n/src/learnRecorded.json`) ne sont **jamais écrites à la main** :

```bash
npm run tutorial:check                 # compile chaque exemple avec le vrai Lean et compare ses réponses
npm run tutorial:check -- --record     # enregistre les nouvelles réponses (si tous les exemples se comportent comme prévu)
npm run tutorial:export                # régénère le projet Lean lean/examples/fundamentals
```

Les exemples sans Mathlib utilisent la toolchain `leanprover/lean4:v4.37.0-rc2` (installée par elan) ; les exemples Mathlib utilisent la toolchain et le Mathlib compilé du projet `mathlib-demo`, en lecture seule (`LVL_MATHLIB_PROJECT` pour en choisir un autre). Rien n'est téléchargé. Quand Lean ou Mathlib change de version, `tutorial:check` signale les exemples dont la réponse a changé ; la page compare aussi la version de Lean de la session avec celle des exemples.

`lean/examples/fundamentals` est un projet Lean (`lakefile.lean`, Mathlib fixé au commit vérifié) : `Fondamentaux/` contient les exemples et corrigés, `Enonces/` les énoncés d'exercices (avec `sorry`), `Erreurs/` les erreurs fréquentes. Ses fichiers sont générés : `tests/unit/fundamentals.test.ts` vérifie qu'ils restent à jour.

---

## 📚 Exemples Mathlib

1. 📥 Dans **Bibliothèque**, préparez Mathlib : le projet `mathlib-demo` est créé dans `LEAN_WORKSPACE_ROOT` (`~/.local/share/LeanVisualLab/workspace` pour l'application de bureau).
2. 📄 Le fichier `MathlibDemo/Catalogue.lean` y est écrit. Pour chacun des 18 théorèmes du catalogue, il contient le `#check` de l'énoncé Mathlib et un théorème nommé `exemple_…` qui l'utilise.
3. 🖱️ Cliquez sur **« Ouvrir les exemples »**, puis **Connecter Lean** et **Synchroniser avec Lean**.
4. ✅ Les 18 déclarations apparaissent avec « Vérifié par Lean 4 (0 erreur) ». On peut les suivre dans la chronologie et dans l'Explorateur.

> [!TIP]
> Le fichier est écrit une seule fois, et **jamais écrasé** : vous pouvez le modifier librement. Supprimez-le pour qu'il soit recréé à la prochaine ouverture de la Bibliothèque.

### 🔎 Chercher dans tout Mathlib

Le catalogue n'en montre que 18, mais **tous les théorèmes de Mathlib sont déjà sur l'ordinateur** dès que `mathlib-demo` est préparé : leurs sources sont dans `mathlib-demo/.lake/packages/mathlib/Mathlib/` (environ 8 800 fichiers), et `import Mathlib` les rend tous utilisables.

1. 🔎 Dans **Bibliothèque → Chercher dans tout Mathlib**, tapez un nom (`Nat.Prime.two_le`) ou des mots anglais (`infinite primes`, `intermediate value`). Tous les mots doivent apparaître dans le nom, l'énoncé ou la description. La première recherche lit les sources (2 à 3 secondes), les suivantes répondent en une fraction de seconde.
2. 📄 Chaque résultat indique sa nature (théorème, lemme, définition…), son fichier et sa ligne, son énoncé et la première phrase de sa description. **« Voir la source »** affiche la déclaration complète, preuve comprise.
3. 📥 **« Rapatrier dans l'éditeur »** ouvre `mathlib-demo` et ajoute `#check @Nom` au fichier ouvert. Après **Connecter Lean** et **Synchroniser avec Lean**, Lean affiche l'énoncé, ou une erreur si le nom n'existe pas.

> [!IMPORTANT]
> La recherche lit le **texte** des sources : rien n'est téléchargé et Lean n'est pas sollicité. Le nom complet est déduit des `namespace` du fichier ; sur 3 000 noms tirés au hasard, Lean en a reconnu 2 980. Seul le `#check` de Lean fait foi.

> [!TIP]
> Pour trouver un théorème depuis une preuve, les tactiques `exact?` et `apply?` font chercher Lean lui-même dans Mathlib.

### 🔤 Index alphabétique des théorèmes

Pour parcourir Mathlib sans savoir quoi taper, **Bibliothèque → Index alphabétique des théorèmes** n'affiche d'abord que l'alphabet.

1. 🔤 Cliquez sur une lettre : ses **sujets** s'ouvrent, avec le nombre de théorèmes de chacun. Un champ permet de filtrer les sujets de la lettre.
2. 📂 Le sujet d'un théorème est l'**espace de noms qui le contient directement** : `Nat.Prime.two_le` est rangé sous **P › Prime**, avec `Int.Prime`, `PNat.Prime` et `Prime` (la liste des espaces de noms réunis est affichée). Les théorèmes qui ne sont dans aucun espace de noms (`mul_comm`) sont dans « Sans espace de noms », à la première lettre de leur nom. Les caractères non latins (`ΓSpec`…) sont sous **#**.
3. 📄 Cliquez sur un sujet : ses théorèmes s'affichent par ordre alphabétique, 50 à la fois, avec les mêmes boutons que la recherche (**« Voir la source »**, **« Rapatrier dans l'éditeur »**).
4. 🔎 **« Chercher « Prime » dans tout Mathlib »** lance la recherche plein texte sur ce mot : elle trouve aussi les théorèmes rangés ailleurs, comme `Nat.prime_two` (sujet `Nat`).

L'index ne retient que les théorèmes et les lemmes (192 589 sur les 245 027 déclarations lues, réparties en 4 813 sujets, plus les groupes « Sans espace de noms »). Il est construit à partir du même texte des sources que la recherche, avec les mêmes limites : seul le `#check` de Lean fait foi.

### 🧩 Chercher par forme d'énoncé (avec Lean)

Quand on ne connaît ni le nom ni les mots, on peut décrire la **forme** de la conclusion. C'est la commande `#find` de Mathlib, exécutée par Lean lui-même : les réponses ne viennent pas du texte des sources, mais de ce que Lean connaît.

1. 🔌 Ouvrez `mathlib-demo` (**« Ouvrir les exemples »**), puis **Connecter Lean**.
2. 🧩 Dans **Bibliothèque → Chercher par forme d'énoncé**, écrivez un motif avec des trous : `_` pour n'importe quelle expression, `?a` pour une même expression répétée. Exemples : `_ + _ = _ + _`, `Nat.Prime _ → 2 ≤ _`, `?a * ?b = ?b * ?a`.
3. ▶️ **« Chercher avec Lean »** : chaque résultat donne le nom et l'énoncé tels que Lean les affiche, avec **« Rapatrier dans l'éditeur »**.

> [!NOTE]
> La **première** recherche d'une session prend plusieurs minutes (3 min 45 mesurées) : Lean examine toutes les déclarations de Mathlib. Les suivantes prennent quelques secondes, jusqu'à une minute pour les motifs très généraux. Lean s'arrête à 20 résultats. La recherche tourne dans un document caché de la session, jamais écrit sur le disque, et demande de la mémoire (environ 8 Go pour le processus Lean qui la porte).

---

## ✅ Tests et vérifications

```bash
npm run lint              # vérification des types TypeScript
npm run format:check      # Prettier (périmètre officiel)
npm test                  # suite complète (unitaires, sécurité, frontend, intégration)
npm run test:unit
npm run test:security
npm run test:frontend
npm run test:integration  # vrai serveur LSP Lean 4 (dépendances, chronologies, widgets) et exemples du tutoriel
npm run tutorial:check    # exemples du tutoriel « Fondamentaux », compilés par Lean
```

📊 État au 26 décembre 2026 (release 0.3.0) :

| Vérification                                |          Résultat           |
| ------------------------------------------- | :-------------------------: |
| 🔤 `npm run lint` et `npm run format:check` |             ✅              |
| 🧪 Tests unitaires, frontend et sécurité    |  ✅ **500** (51 fichiers)   |
| 🔌 Tests d'intégration avec le vrai Lean    |   ✅ **64** (7 fichiers)    |
| 🎓 `npm run tutorial:check`                 | ✅ 76 compilations, 0 écart |

🧪 `tests/integration` s'exécute contre un vrai `lean --server` lorsqu'il est installé, et signale les tests ignorés quand `lean` est absent. Des scénarios de navigateur (Chromium + vrai Lean) se trouvent dans `tests/e2e/`.

> [!NOTE]
> La CI GitHub est désactivée : toutes les vérifications se font en local.

---

## ⚠️ Limitations connues

- 🤖 L'assistant OpenRouter (modèles `:free`) explique le contexte réel de Lean 4 sans jamais vérifier de preuve.
- 📂 Le scan de `LEAN_WORKSPACE_ROOT` descend jusqu'à 4 niveaux (en ignorant `.lake`, `.git`, `node_modules`, `build` et `target`).
- 🧩 Widgets `ProofWidgets4` : ceux qui ont besoin de leur JavaScript (`InteractiveExpr`, `PenroseDiagram`…) sont seulement nommés ; le Markdown reste brut ([détails](docs/specifications/LEAN_WIDGETS.md)).
- 🕓 L'historique des versions est lié au chemin du projet ; les explications de l'IA ne durent que la session.
- 📊 Cockpit de preuve : Lean ne date pas l'exécution des tactiques et ne donne pas les dépendances transitives (seulement les axiomes atteints). La courbe des objectifs suit donc l'ordre du texte, et la chronologie est un journal tenu par l'application (gardé dans le navigateur ou l'application, 40 déclarations et 100 événements chacune au plus). Les chiffres du fichier demandent « Analyser le fichier ».
- 🗂️ Cockpit du projet : il ne compte que les fichiers analysés dans la session en cours ; il n'y a pas encore de bouton « Analyser tous les fichiers ». L'historique gardé est lié à l'ordinateur et au navigateur (ou à l'application) : il ne se partage pas.
- 💾 Dans l'application de bureau, « Fichier préparé » s'affiche même si l'enregistrement d'un export échoue.
- 🗃️ Un projet qui partage le Mathlib de `mathlib-demo` suit sa version et ne fonctionne plus si `mathlib-demo` est supprimé.
- 🔎 La recherche dans tout Mathlib et l'index alphabétique lisent le **texte** des sources : environ 99,3 % des noms sont exacts (échantillon de 3 000), seul le `#check` de Lean fait foi. Les déclarations créées par des commandes (`alias`, `@[to_additive]`…) n'y figurent pas. L'index reste en mémoire (environ 110 Mo) tant que le service tourne ; relancez l'application après une mise à jour de Mathlib.
- 🔤 Dans l'index alphabétique, un théorème est rangé sous l'espace de noms qui le contient : `Nat.prime_two` est sous **N › Nat**, pas sous **P › Prime**. Le bouton « Chercher « sujet » dans tout Mathlib » complète l'index.
- 🧩 La recherche par forme d'énoncé est lente la première fois (plusieurs minutes), gourmande en mémoire (environ 8 Go) et limitée à 20 résultats.
- 🎓 Le tutoriel a été vérifié avec Lean 4.37.0-rc2 ; sa mise à jour pour une autre version se fait à la main avec `npm run tutorial:check`. Ses exemples se copient dans l'éditeur (pas de bouton « Essayer »).
- 📄 `Catalogue.lean` n'est jamais mis à jour automatiquement : si le catalogue change dans une future version, il faut supprimer l'ancien fichier pour obtenir le nouveau.
- 🪟 Pas de paquet Windows ni macOS pour la version 0.3.0 (la 0.1.3 Windows est expérimentale).
- 🦀 La compilation de bureau demande Rust et les SDK natifs Linux/Windows/macOS.
- ⚖️ Licence : MIT ([`LICENSE`](LICENSE)).

---

## 🛠️ Dépannage

| Symptôme                                          | Solution                                                                                                |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| ❌ « Service Lean non installé »                  | Installez `elan`, puis lancez `lake build` dans `lean/examples/phase0-demo` (toolchain `v4.14.0`)       |
| 🚫 « Origine non autorisée » (`403`)              | Vérifiez `LEAN_BRIDGE_ALLOWED_ORIGINS` et passez par `http://localhost:3000`                            |
| 📁 « Chemin hors répertoire autorisé » (`403`)    | Donnez à `LEAN_WORKSPACE_ROOT` le chemin absolu du dossier de vos projets Lean                          |
| 📭 Aucune déclaration après « Connecter Lean »    | Cliquez sur **Synchroniser avec Lean** : la connexion démarre seulement le moteur                       |
| 🐢 Premier `import Mathlib` très long             | Normal : Lean charge Mathlib, cela peut prendre plusieurs minutes la première fois                      |
| 📚 Bibliothèque : « Mathlib non installé » en web | Lancez `npm run dev` avec `LEAN_WORKSPACE_ROOT` sur le dossier qui contient `mathlib-demo`              |
| 🔤 Index ou recherche : « sources introuvables »  | Préparez Mathlib dans la Bibliothèque : l'index lit `mathlib-demo/.lake/packages/mathlib/Mathlib/`      |
| ⏳ Recherche par forme : « Lean cherche… » long   | Normal la première fois dans une session (plusieurs minutes) ; les suivantes prennent quelques secondes |
| 💾 Théorème vérifié mais pas sur le disque        | Cliquez sur **Enregistrer** : rapatrier et synchroniser n'écrivent rien dans le fichier                 |
| 🎓 Fondamentaux : « version différente »          | La session utilise une autre version de Lean que les exemples ; lancez `npm run tutorial:check`         |
| 📦 `apt` : « déjà la version la plus récente »    | Un paquet de même numéro est installé : relancez la commande avec `--reinstall`                         |
| 📊 Cockpit du projet vide                         | Ouvrez chaque fichier dans l'Explorateur et lancez « Analyser le fichier » dans cette session           |
| 🖥️ Bureau : échec de chargement `libstdc++.so.6`  | Lancez le binaire avec `env -u LD_LIBRARY_PATH -u LD_PRELOAD` (environnement pollué par le bureau hôte) |

---

## 📖 Documentation du projet

| Document                                                    | Contenu                                               |
| ----------------------------------------------------------- | ----------------------------------------------------- |
| 🧭 [`CONTEXT.md`](CONTEXT.md)                               | État complet du projet, ce qui est fait, ce qui reste |
| 📝 [`CHANGELOG.md`](CHANGELOG.md)                           | Historique des versions                               |
| 📐 `docs/specifications/`                                   | Spécifications des phases 0 à 3, Explorateur, widgets |
| 🏛️ `docs/architecture/`, `docs/adr/`                        | Architecture, modèle de données, décisions            |
| 📊 `docs/reports/`                                          | Comptes rendus d'audit et de validation locale        |
| 🔐 [`SECURITY.md`](SECURITY.md), `docs/security/`           | Politique de sécurité et modèle de menace             |
| 🤝 [`CONTRIBUTING.md`](CONTRIBUTING.md)                     | Contribuer au projet                                  |
| 🚢 [`docs/RELEASE_READINESS.md`](docs/RELEASE_READINESS.md) | Préparer une version                                  |
| 🎨 [`docs/assets/brand/`](docs/assets/brand/)               | Logo (SVG et PNG) et logotype                         |
| 📸 [`docs/assets/screenshots/`](docs/assets/screenshots/)   | Captures d'écran du README                            |
| 🎬 [`video/`](video/)                                       | Scénario, narration et sous-titres du tutoriel vidéo  |

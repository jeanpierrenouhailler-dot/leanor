# Phase 5.1 — Finition visuelle : avant / après

Ce rapport couvre la section 9 « Finition visuelle » de la spécification de la phase 5.1. Toutes les
captures viennent de l’application réelle : le service local, le projet de démonstration
`phase0-demo` et Lean 4.14.0 connecté. Il n’y a aucune maquette.

- Les captures « avant » sont dans [`phase51-visual/before/`](phase51-visual/before/).
- Les captures « après » sont dans [`phase51-visual/after/`](phase51-visual/after/).

Règles suivies (section 2 de la spécification) :

- rien de ce qui existait n’a été reconstruit ;
- aucune bibliothèque n’a été ajoutée ;
- l’architecture SVG des cartes est intacte ;
- chaque changement est petit et justifié par un défaut observé.

## 1. Audit (9.1)

L’application a été parcourue sur les écrans suivants : accueil, espace de travail hors connexion
puis connecté, explorateur, cockpit avant et après l’analyse, chronologie, bibliothèque. Chaque écran
a été vu en thème sombre et en thème clair, et en trois largeurs : bureau (1024 à 1425 px), tablette
(768 px) et mobile (375 px).

Douze défauts ont été relevés :

| N°  | Défaut observé                                                                                                                                                                             | Où                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------- |
| V1  | Les infobulles cachées élargissent la page : sa largeur réelle est de 1522 px pour une fenêtre de 1425, et de 566 px pour 375 px sur mobile. Une barre de défilement horizontale apparaît. | partout           |
| V2  | Fausse alarme au démarrage : « Lake n’est pas installé » et « Lean n’est pas encore opérationnel » s’affichent pendant que le service démarre encore.                                      | accueil           |
| V3  | La version de Lean s’affiche en entier dans la barre d’état (« Lean (version 4.37.1, x86_64-unknown-linux-gnu, commit …, Release) »). Le séparateur « \| » reste seul en début de ligne.   | barre d’état      |
| V4  | Sur mobile, la barre d’outils déborde jusqu’à 445 px. Les icônes « ? » s’y accumulent.                                                                                                     | barre d’état      |
| V5  | La mention au-dessus du titre de l’accueil est périmée : « Phase 3 · Dépendances réelles & arbre par mvarId ».                                                                             | accueil           |
| V6  | Un message en anglais s’affiche dans l’interface française : « Lean 4 server returned no tactic or term goal… ».                                                                           | état de preuve    |
| V7  | Des valeurs internes brutes apparaissent dans la chronologie : `complete`, `dependencies`, `confirmed`.                                                                                    | cockpit           |
| V8  | Les pluriels ne sont pas accordés : « 1 initiaux », « 0 erreur(s) », « 2 tactique(s) », « but(s) ».                                                                                        | cockpit, cartes   |
| V9  | Le sélecteur de fichier de l’explorateur est trop étroit pour les chemins.                                                                                                                 | explorateur       |
| V10 | Dans « Déclarations du fichier », le nom des déclarations est tronqué : leur espace de noms prend toute la place.                                                                          | espace de travail |
| V11 | La barre d’outils de l’éditeur est coupée (« Moteur Lean indisponible — Non v… »). Les boutons « Edit » / « View » sont en anglais.                                                        | espace de travail |
| V12 | Le panneau de droite défile horizontalement à 1024 px (609 px de contenu pour 387 px de place).                                                                                            | espace de travail |

Un autre défaut avait été soupçonné : en thème sombre, des boutons qui semblaient désactivés. Ce
n’en est pas un. Leur style calculé est correct (fond sombre, texte clair) : la capture avait été
prise pendant la transition de couleur.

## 2. Corrections

| N°  | Correction                                                                                                                                                                                                                                                                                                                                               | Fichiers                                                                                        |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| V1  | L’infobulle sort de la mise en page tant qu’elle est cachée (`hidden` puis `block` au survol ou au focus). Elle s’ouvre vers l’intérieur de la fenêtre quand elle est près d’un bord, et sa largeur est bornée à celle de la fenêtre.                                                                                                                    | `packages/ui/src/components.tsx`                                                                |
| V2  | Tant que la première vérification de l’environnement n’a pas répondu, l’accueil ne dit rien : ni « installé » ni « manquant ». La carte « Créer un projet » affiche « Vérification de l’environnement Lean… ». L’alerte n’apparaît que si la vérification se termine sans environnement.                                                                 | `App.tsx`, `WelcomeScreen.tsx`, `CreateProjectCard.tsx`                                         |
| V3  | La barre d’état affiche « Lean 4.37.1 » ; le texte complet reste visible au survol. Le séparateur « \| » est supprimé : l’espacement suffit, même quand la ligne passe à la ligne.                                                                                                                                                                       | `WorkspaceToolbar.tsx`, `StatusLabel`                                                           |
| V4  | Le groupe de droite passe à la ligne au besoin (`flex-wrap`). Sur téléphone, les « ? » de la barre d’outils sont masqués : chaque bouton garde un nom accessible.                                                                                                                                                                                        | `WorkspaceToolbar.tsx`                                                                          |
| V5  | La mention devient « Lean 4 · Cartes de validation et cockpit de preuve », un texte qui ne vieillit pas avec les phases.                                                                                                                                                                                                                                 | `translations.ts`                                                                               |
| V6  | Le pont et l’interface partagent la constante `NO_GOAL_AT_CURSOR`. L’interface traduit ce message : « Lean ne signale aucun objectif (tactique ou terme) à la position du curseur. Placez le curseur dans une preuve. »                                                                                                                                  | `factories.ts`, `lspClient.ts`, `ProofStateView.tsx`                                            |
| V7  | Chaque détail est traduit (« élaboration terminée », « avec l’analyse des dépendances », « terme confirmé par le noyau »). Seul le texte d’une erreur reste en police à chasse fixe.                                                                                                                                                                     | `EventTimeline.tsx`                                                                             |
| V8  | Un texte compté peut porter ses formes séparées par « \| » : « un\|plusieurs », ou « zéro\|un\|plusieurs » quand le français met 0 au singulier. La forme est choisie selon `{count}`, avec le même `fill` partagé dans tout le cockpit et les cartes. Les objectifs se lisent « 1 objectif initial · 0 créé en route · au plus 1 ouvert · 0 division ». | `packages/i18n/src/plural.ts`, `cockpitTranslations.ts`, `flowTranslations.ts`, `GoalChart.tsx` |
| V9  | Le sélecteur de fichier s’élargit : 16 rem, puis 18 rem sur grand écran.                                                                                                                                                                                                                                                                                 | `ExplorerView.tsx`                                                                              |
| V10 | Le dernier segment du nom reste visible ; c’est l’espace de noms qui est coupé, en gris. Le nom complet reste au survol et pour les lecteurs d’écran.                                                                                                                                                                                                    | `WorkbenchView.tsx`                                                                             |
| V11 | Les en-têtes de panneau passent à la ligne au lieu de couper leurs actions. « Edit » et « View » deviennent « Éditer » et « Lire ».                                                                                                                                                                                                                      | `PanelHeader`, `WorkbenchView.tsx`                                                              |
| V12 | De 1024 à 1280 px, l’espace de travail a deux colonnes (fichiers et éditeur), avec le panneau de preuve en dessous sur toute la largeur. Les trois colonnes ne commencent qu’à 1280 px.                                                                                                                                                                  | `WorkbenchView.tsx`                                                                             |

Deux autres réglages ont été faits pendant la vérification :

- les barres de défilement, listes et contrôles natifs suivent le thème (`color-scheme`), alors
  qu’ils restaient blancs en thème sombre ;
- l’état de synchronisation n’apparaît plus dans la portée « Tout le projet », où il n’avait pas de
  sens.

## 3. Avant / après

| Écran                                                | Avant                                                              | Après                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Accueil pendant le démarrage (V2)                    | [avant](phase51-visual/before/01-accueil-chargement.jpg)           | [après](phase51-visual/after/01-accueil-chargement.jpg)           |
| Accueil prêt (V3, V5)                                | [avant](phase51-visual/before/02-accueil-pret.jpg)                 | [après](phase51-visual/after/02-accueil-pret.jpg)                 |
| Espace de travail hors connexion, 1024 px (V11, V12) | [avant](phase51-visual/before/03-espace-hors-connexion.jpg)        | [après](phase51-visual/after/03-espace-hors-connexion.jpg)        |
| Espace de travail connecté                           | [avant](phase51-visual/before/04-espace-connecte.jpg)              | [après](phase51-visual/after/04-espace-connecte.jpg)              |
| Cockpit avant l’analyse (V8)                         | [avant](phase51-visual/before/05-cockpit-avant-analyse.jpg)        | [après](phase51-visual/after/05-cockpit-avant-analyse.jpg)        |
| Cockpit validé par le noyau                          | [avant](phase51-visual/before/06-cockpit-valide.jpg)               | [après](phase51-visual/after/06-cockpit-valide.jpg)               |
| Objectifs et tactiques (V8)                          | [avant](phase51-visual/before/07-cockpit-dependances.jpg)          | [après](phase51-visual/after/08-cockpit-objectifs-tactiques.jpg)  |
| Chronologie (V7, sessions)                           | [avant](phase51-visual/before/08-cockpit-chronologie-synthese.jpg) | [après](phase51-visual/after/09-cockpit-chronologie-sessions.jpg) |
| Mobile, accueil sombre (V1, V4)                      | [avant](phase51-visual/before/11-mobile-accueil-sombre.jpg)        | [après](phase51-visual/after/13-mobile-accueil-sombre.jpg)        |
| Tablette, accueil sombre (V3, V4)                    | [avant](phase51-visual/before/12-tablette-accueil-sombre.jpg)      | [après](phase51-visual/after/14-tablette-accueil-sombre.jpg)      |

Captures nouvelles, sans équivalent « avant » :

- le menu d’export : [07](phase51-visual/after/07-cockpit-export.jpg) ;
- le cockpit du projet : [10](phase51-visual/after/10-cockpit-projet.jpg),
  [11](phase51-visual/after/11-cockpit-projet-fichiers.jpg), en mobile
  [12](phase51-visual/after/12-mobile-cockpit-projet-sombre.jpg) et en thème clair
  [15](phase51-visual/after/15-cockpit-projet-clair.jpg).

Largeur réelle de la page, mesurée dans l’application (`scrollWidth`) :

| Fenêtre         | Avant   | Après                                            |
| --------------- | ------- | ------------------------------------------------ |
| bureau 1425 px  | 1522 px | sans débordement                                 |
| bureau 1024 px  | —       | 1009 px (barre de défilement verticale comprise) |
| tablette 768 px | —       | 768 px                                           |
| mobile 375 px   | 566 px  | 375 px                                           |

## 4. États de l’interface (9.7)

Chaque état a été vérifié sur l’application réelle ou couvert par un test.

| État                                    | Ce que montre l’interface                                                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| aucun projet                            | « Projet non ouvert » ; dans l’explorateur, invitation à ouvrir la démonstration                                                      |
| chargement                              | « Démarrage du service… », « Vérification de l’environnement Lean… », aucune alarme                                                   |
| analyse en cours, terminée, interrompue | pipeline et chronologie (« Analyse lancée / terminée / interrompue »)                                                                 |
| erreur Lean                             | verdict « Erreur », messages de Lean ; détail de l’erreur en police à chasse fixe                                                     |
| erreur de communication                 | bandeau de liaison perdue, inchangé                                                                                                   |
| aucune déclaration                      | « Aucune déclaration », avec un exemple de fichier qui en contient                                                                    |
| graphe vide, dépendances non analysées  | « Lean ne donne les dépendances qu’à la demande » ; aucun chiffre sans réponse                                                        |
| partiellement observable                | cockpit du projet : seuls les fichiers analysés dans cette session sont comptés, les observations plus anciennes sont montrées à part |

Aucun vert n’est utilisé pour un résultat incertain (9.3). Dans le cockpit du projet, la barre des
déclarations ne colore en vert que les déclarations acceptées par Lean ; « non vérifiées » et « en
cours » restent gris ou bleus.

## 5. Ce qui reste

- Hors connexion, l’espace de travail empile encore trois encadrés « Exemple statique » quasi
  identiques. Les fusionner demande de revoir la façon dont chaque panneau annonce sa source : ce
  n’est pas une retouche visuelle.
- Le lien « Nouveau sur Lean ? » est centré sur mobile quand il passe à la ligne. Ce défaut est
  mineur.

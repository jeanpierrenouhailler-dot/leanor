/**
 * Contextual onboarding: one short tour per screen, offered on the first
 * visit of that screen and available again from the toolbar. Each step may
 * point at an element through its `data-tour` anchor; a step whose anchor is
 * not on screen (e.g. Lean not connected yet) is shown as a centred card.
 *
 * UI labels quoted here must match the real translations of the app.
 */

export type ScreenTourId =
  'welcome' | 'workbench' | 'explorer' | 'docs' | 'learn' | 'library' | 'guides';

export const SCREEN_TOUR_IDS: readonly ScreenTourId[] = [
  'welcome',
  'workbench',
  'explorer',
  'docs',
  'learn',
  'library',
  'guides',
];

export interface ScreenTourStep {
  id: string;
  title: string;
  body: string;
  /** Value of the `data-tour` attribute of the element to highlight. */
  target?: string;
}

export interface ScreenTour {
  /** Screen name, as shown in the first-visit card. */
  name: string;
  /** One sentence shown in the first-visit card. */
  intro: string;
  steps: ScreenTourStep[];
}

export interface ScreenTourDictionary {
  helpButton: string;
  dialogLabel: string;
  promptLabel: string;
  promptTitle: string;
  promptSteps: string;
  start: string;
  later: string;
  closePrompt: string;
  stepOf: string;
  next: string;
  previous: string;
  finish: string;
  close: string;
  notShown: string;
  screens: Record<ScreenTourId, ScreenTour>;
}

const fr: ScreenTourDictionary = {
  helpButton: 'Aide de cet écran',
  dialogLabel: 'Aide de l’écran',
  promptLabel: 'Première visite de cet écran',
  promptTitle: 'Première visite :',
  promptSteps: 'étapes',
  start: 'Découvrir',
  later: 'Plus tard',
  closePrompt: 'Fermer la proposition',
  stepOf: 'Étape',
  next: 'Suivant',
  previous: 'Précédent',
  finish: 'Terminer',
  close: 'Fermer l’aide',
  notShown:
    'Cet élément n’est pas affiché pour l’instant : il apparaît quand la situation le permet (projet ouvert, Lean connecté, fichier choisi…).',
  screens: {
    welcome: {
      name: 'Accueil',
      intro: 'Repérez où commencer et comment rejoindre les autres écrans.',
      steps: [
        {
          id: 'hero',
          title: 'Ce que fait l’application',
          body: 'Lean Visual Lab montre comment Lean 4 vérifie une preuve : buts, tactiques, branches et verdict. Tout ce qui est affiché vient du vrai moteur Lean ; rien n’est inventé.',
          target: 'welcome-hero',
        },
        {
          id: 'open-demo',
          title: 'Commencer par la démonstration',
          body: '« Ouvrir le projet de démonstration » ouvre un petit projet prêt à l’emploi dans l’espace de travail. « Ouvrir l’espace de travail » y va sans rien ouvrir.',
          target: 'open-demo',
        },
        {
          id: 'docs',
          title: 'Nouveau sur Lean ?',
          body: 'Ce lien ouvre la Documentation : un glossaire des mots de Lean et une encyclopédie illustrée.',
          target: 'nav-docs',
        },
        {
          id: 'nav',
          title: 'Les écrans de l’application',
          body: 'La barre du haut mène à l’espace de travail, à l’Explorateur, à la Documentation, à la Bibliothèque Mathlib et aux Guides. Chaque écran a sa propre aide.',
          target: 'main-nav',
        },
        {
          id: 'connect',
          title: 'Connecter Lean',
          body: '« Connecter Lean » démarre le moteur Lean. Il faut ensuite « Synchroniser avec Lean » dans l’espace de travail pour lui envoyer un fichier.',
          target: 'connect-lean',
        },
        {
          id: 'help',
          title: 'Retrouver de l’aide',
          body: 'Le bouton « Aide de cet écran » relance cette aide sur l’écran affiché. La boussole lance la visite guidée complète. Les réglages (langue, thème, IA, aides) sont dans « Paramètres ».',
          target: 'screen-help',
        },
      ],
    },
    workbench: {
      name: 'Espace de travail',
      intro: 'Ouvrez un fichier, envoyez-le à Lean et lisez ce qu’il répond.',
      steps: [
        {
          id: 'project',
          title: 'Projet et fichiers',
          body: 'Choisissez un fichier .lean du projet ouvert. Un projet externe reste en lecture seule tant que vous ne l’avez pas approuvé.',
          target: 'project-panel',
        },
        {
          id: 'declarations',
          title: 'Déclarations du fichier',
          body: 'Lean liste les théorèmes et définitions du fichier. Un clic choisit une déclaration et charge la chronologie de ses tactiques.',
          target: 'declarations',
        },
        {
          id: 'editor',
          title: 'Le code Lean',
          body: 'Le fichier s’affiche et se modifie ici. Les erreurs signalées par Lean sont soulignées à leur ligne.',
          target: 'lean-editor',
        },
        {
          id: 'sync',
          title: 'Envoyer le fichier à Lean',
          body: '« Synchroniser avec Lean » envoie le texte actuel au moteur. Le bouton reste grisé tant que Lean n’est pas connecté.',
          target: 'sync-document',
        },
        {
          id: 'proof-state',
          title: 'État de preuve',
          body: 'Les hypothèses et le but que Lean rapporte à la position du curseur. « Interroger état de preuve » demande cet état pour la ligne choisie.',
          target: 'proof-state',
        },
        {
          id: 'proof-graph',
          title: 'Chronologie et arbre',
          body: 'Ces onglets passent de l’état de preuve à la chronologie des tactiques et à l’arbre des buts, construits à partir des réponses de Lean.',
          target: 'proof-graph',
        },
        {
          id: 'verification',
          title: 'Résultat de vérification',
          body: 'Le verdict de Lean pour la version envoyée, avec ses diagnostics. « Vérifié par Lean 4 » n’apparaît qu’une fois que Lean a fini de traiter cette version.',
          target: 'verification-result',
        },
      ],
    },
    explorer: {
      name: 'Explorateur',
      intro:
        'Explorez sur une carte ce que Lean a observé d’un théorème, d’un fichier ou du projet.',
      steps: [
        {
          id: 'header',
          title: 'L’Explorateur de validation',
          body: 'Choisissez un fichier et un élément : la carte montre ses buts, ses tactiques, ses branches et le verdict de Lean. Ce que Lean ne rapporte pas est affiché « non observable ».',
          target: 'explorer-header',
        },
        {
          id: 'levels',
          title: 'Projet, Fichier, Élément',
          body: 'Changez d’échelle : la carte du projet (imports entre fichiers), celle d’un fichier (liens entre déclarations) ou celle d’un seul élément.',
          target: 'explorer-levels',
        },
        {
          id: 'detail',
          title: 'Niveau de détail',
          body: 'Découverte, Intermédiaire ou Expert : le même contenu, plus ou moins détaillé. Ce choix est partagé avec l’espace de travail.',
          target: 'explorer-detail',
        },
        {
          id: 'status',
          title: 'Synchronisation',
          body: 'Indique si la carte correspond au texte que Lean a vérifié. Une modification non envoyée est signalée ici.',
          target: 'explorer-status',
        },
        {
          id: 'map',
          title: 'La carte',
          body: 'Cliquez sur un nœud pour voir sa provenance. Recherche, filtres et mini-carte aident à se repérer ; les exports (SVG, PNG, JSON) et la comparaison des versions sont dans la barre de la carte. « Analyser les dépendances » ajoute les constantes et axiomes utilisés.',
          target: 'explorer-map',
        },
      ],
    },
    docs: {
      name: 'Documentation',
      intro: 'Trouvez le sens d’un mot de Lean ou lisez une fiche illustrée.',
      steps: [
        {
          id: 'header',
          title: 'La Documentation',
          body: 'Des explications courtes pour débuter avec Lean 4, sans quitter l’application.',
          target: 'docs-header',
        },
        {
          id: 'tabs',
          title: 'Glossaire et encyclopédie',
          body: 'Le Glossaire définit les mots de Lean (tactique, but, hypothèse…). L’Encyclopédie Lean les illustre par des exemples.',
          target: 'docs-tabs',
        },
        {
          id: 'search',
          title: 'Chercher un mot',
          body: 'Tapez un mot pour filtrer le glossaire.',
          target: 'docs-search',
        },
      ],
    },
    library: {
      name: 'Bibliothèque',
      intro: 'Préparez le projet Mathlib et ouvrez des théorèmes prêts à l’emploi.',
      steps: [
        {
          id: 'status',
          title: 'Le projet Mathlib',
          body: 'État du projet « mathlib-demo » sur cet ordinateur. Sa préparation télécharge Mathlib : plusieurs Go et plusieurs minutes.',
          target: 'library-status',
        },
        {
          id: 'examples',
          title: 'Ouvrir les exemples',
          body: '« Ouvrir les exemples » ouvre le fichier Catalogue.lean dans l’espace de travail. Il faut ensuite « Connecter Lean » puis « Synchroniser avec Lean ».',
          target: 'library-examples',
        },
        {
          id: 'search',
          title: 'Chercher dans tout Mathlib',
          body: 'Tous les théorèmes de Mathlib sont sur cet ordinateur. Cherchez par nom ou par mots anglais, lisez la source, puis « Rapatrier dans l’éditeur » : Lean confirme alors le théorème.',
          target: 'library-search',
        },
        {
          id: 'alphabet',
          title: 'L’index alphabétique',
          body: 'Sans rien taper : cliquez sur une lettre, puis sur un sujet (par exemple P, puis Prime) pour voir ses théorèmes, lire leur source et les rapatrier.',
          target: 'library-alphabet',
        },
        {
          id: 'pattern',
          title: 'Chercher par forme d’énoncé',
          body: 'Décrivez la forme d’une conclusion, par exemple « _ + _ = _ + _ » : Lean lui-même cherche les théorèmes qui ont cette forme. Il faut une session Lean connectée sur mathlib-demo.',
          target: 'library-pattern',
        },
        {
          id: 'catalog',
          title: 'Le catalogue',
          body: 'Les théorèmes sont rangés par domaine. Ouvrez un domaine pour lire l’énoncé Mathlib de chaque théorème.',
          target: 'library-catalog',
        },
      ],
    },
    learn: {
      name: 'Fondamentaux',
      intro:
        'Apprenez Lean pas à pas, avec des exemples vérifiés par Lean et des exercices corrigés.',
      steps: [
        {
          id: 'header',
          title: 'Les Fondamentaux de Lean',
          body: 'Un tutoriel en neuf chapitres, du premier #eval aux preuves par récurrence et à Mathlib. Le public, les prérequis, la durée et la licence sont indiqués en tête.',
          target: 'learn-header',
        },
        {
          id: 'tested',
          title: 'Vérifié par Lean',
          body: 'Les réponses de Lean affichées viennent de Lean lui-même. Une fois Lean connecté, cet encadré compare sa version avec celle des exemples.',
          target: 'learn-tested',
        },
        {
          id: 'toc',
          title: 'Le sommaire et la progression',
          body: 'Un clic mène au chapitre choisi. Le compteur suit les exercices que vous avez cochés comme réussis.',
          target: 'learn-toc',
        },
        {
          id: 'example',
          title: 'Un exemple résolu',
          body: 'Le code, un bouton pour le copier, puis la réponse exacte de Lean. Les mots soulignés en pointillés ouvrent le glossaire.',
          target: 'learn-first-example',
        },
        {
          id: 'steps',
          title: 'Pas à pas',
          body: 'Dans une preuve, les flèches montrent l’état de la preuve avant chaque ligne : les hypothèses, puis le but après ⊢.',
          target: 'learn-first-steps',
        },
      ],
    },
    guides: {
      name: 'Guides',
      intro: 'Lisez comment préparer un grand projet Lean avant de pouvoir le vérifier.',
      steps: [
        {
          id: 'header',
          title: 'Les guides',
          body: 'Un guide décrit pas à pas la mise en place d’un cas complexe. C’est de la documentation : l’application ne télécharge ni ne compile rien.',
          target: 'guides-header',
        },
        {
          id: 'not-run',
          title: 'Guide non exécuté',
          body: 'Cet encadré rappelle que les commandes n’ont pas été lancées : aucun verdict de Lean n’est connu pour cet exemple.',
          target: 'guides-not-run',
        },
        {
          id: 'facts',
          title: 'Ce que l’exemple demande',
          body: 'Version de Lean, commit de Mathlib, nombre de dépendances : à lire avant de télécharger quoi que ce soit.',
          target: 'guides-facts',
        },
        {
          id: 'toc',
          title: 'Le sommaire',
          body: 'Un clic mène à l’étape choisie. Chaque étape donne son objectif, des commandes à copier et des points à vérifier.',
          target: 'guides-toc',
        },
        {
          id: 'outcomes',
          title: 'Lire le résultat',
          body: 'Ce que signifie chaque réponse possible de Lean : preuve acceptée, sorry, axiome ajouté, erreur de compilation.',
          target: 'guides-outcomes',
        },
      ],
    },
  },
};

const en: ScreenTourDictionary = {
  helpButton: 'Help for this screen',
  dialogLabel: 'Screen help',
  promptLabel: 'First visit of this screen',
  promptTitle: 'First visit:',
  promptSteps: 'steps',
  start: 'Show me',
  later: 'Later',
  closePrompt: 'Close the suggestion',
  stepOf: 'Step',
  next: 'Next',
  previous: 'Previous',
  finish: 'Finish',
  close: 'Close the help',
  notShown:
    'This element is not shown yet: it appears when it applies (project open, Lean connected, file chosen…).',
  screens: {
    welcome: {
      name: 'Welcome',
      intro: 'Find where to start and how to reach the other screens.',
      steps: [
        {
          id: 'hero',
          title: 'What the application does',
          body: 'Lean Visual Lab shows how Lean 4 checks a proof: goals, tactics, branches and verdict. Everything shown comes from the real Lean engine; nothing is made up.',
          target: 'welcome-hero',
        },
        {
          id: 'open-demo',
          title: 'Start with the demo',
          body: '“Open Demo Project” opens a small ready-to-use project in the workbench. “Open Workbench” goes there without opening anything.',
          target: 'open-demo',
        },
        {
          id: 'docs',
          title: 'New to Lean?',
          body: 'This link opens the Documentation: a glossary of Lean words and an illustrated encyclopedia.',
          target: 'nav-docs',
        },
        {
          id: 'nav',
          title: 'The screens of the application',
          body: 'The top bar leads to the Workbench, the Explorer, the Documentation, the Mathlib Library and the Guides. Each screen has its own help.',
          target: 'main-nav',
        },
        {
          id: 'connect',
          title: 'Connect Lean',
          body: '“Connect Lean” starts the Lean engine. Then use “Sync with Lean” in the Workbench to send it a file.',
          target: 'connect-lean',
        },
        {
          id: 'help',
          title: 'Getting help again',
          body: 'The “Help for this screen” button starts this help again on the current screen. The compass starts the full guided tour. Settings (language, theme, AI, help) are under “Settings”.',
          target: 'screen-help',
        },
      ],
    },
    workbench: {
      name: 'Workbench',
      intro: 'Open a file, send it to Lean and read what it answers.',
      steps: [
        {
          id: 'project',
          title: 'Project and files',
          body: 'Choose a .lean file of the open project. An external project stays read-only until you trust it.',
          target: 'project-panel',
        },
        {
          id: 'declarations',
          title: 'Declarations of the file',
          body: 'Lean lists the theorems and definitions of the file. A click chooses a declaration and loads the timeline of its tactics.',
          target: 'declarations',
        },
        {
          id: 'editor',
          title: 'The Lean code',
          body: 'The file is shown and edited here. Errors reported by Lean are underlined on their line.',
          target: 'lean-editor',
        },
        {
          id: 'sync',
          title: 'Send the file to Lean',
          body: '“Sync with Lean” sends the current text to the engine. The button stays disabled while Lean is not connected.',
          target: 'sync-document',
        },
        {
          id: 'proof-state',
          title: 'Proof state',
          body: 'The hypotheses and goal that Lean reports at the cursor. “Query proof state” asks for that state at the chosen line.',
          target: 'proof-state',
        },
        {
          id: 'proof-graph',
          title: 'Timeline and tree',
          body: 'These tabs switch from the proof state to the tactic timeline and the goal tree, built from Lean’s answers.',
          target: 'proof-graph',
        },
        {
          id: 'verification',
          title: 'Verification result',
          body: 'Lean’s verdict for the version sent, with its diagnostics. “Verified by Lean 4” only appears once Lean has finished processing that version.',
          target: 'verification-result',
        },
      ],
    },
    explorer: {
      name: 'Explorer',
      intro: 'Explore on a map what Lean observed about a theorem, a file or the project.',
      steps: [
        {
          id: 'header',
          title: 'The validation explorer',
          body: 'Choose a file and an element: the map shows its goals, tactics, branches and Lean’s verdict. What Lean does not report is shown as “not observable”.',
          target: 'explorer-header',
        },
        {
          id: 'levels',
          title: 'Project, File, Element',
          body: 'Change scale: the project map (imports between files), a file map (links between declarations) or a single element.',
          target: 'explorer-levels',
        },
        {
          id: 'detail',
          title: 'Level of detail',
          body: 'Discovery, Intermediate or Expert: the same content, more or less detailed. The choice is shared with the Workbench.',
          target: 'explorer-detail',
        },
        {
          id: 'status',
          title: 'Synchronization',
          body: 'Tells whether the map matches the text Lean checked. An edit that was not sent is reported here.',
          target: 'explorer-status',
        },
        {
          id: 'map',
          title: 'The map',
          body: 'Click a node to see where it comes from. Search, filters and the minimap help you find your way; exports (SVG, PNG, JSON) and version comparison are in the map’s bar. “Analyse dependencies” adds the constants and axioms used.',
          target: 'explorer-map',
        },
      ],
    },
    docs: {
      name: 'Documentation',
      intro: 'Look up a Lean word or read an illustrated entry.',
      steps: [
        {
          id: 'header',
          title: 'The Documentation',
          body: 'Short explanations to get started with Lean 4, without leaving the application.',
          target: 'docs-header',
        },
        {
          id: 'tabs',
          title: 'Glossary and encyclopedia',
          body: 'The Glossary defines Lean words (tactic, goal, hypothesis…). The Lean encyclopedia illustrates them with examples.',
          target: 'docs-tabs',
        },
        {
          id: 'search',
          title: 'Search a word',
          body: 'Type a word to filter the glossary.',
          target: 'docs-search',
        },
      ],
    },
    library: {
      name: 'Library',
      intro: 'Prepare the Mathlib project and open ready-to-use theorems.',
      steps: [
        {
          id: 'status',
          title: 'The Mathlib project',
          body: 'State of the “mathlib-demo” project on this computer. Preparing it downloads Mathlib: several GB and several minutes.',
          target: 'library-status',
        },
        {
          id: 'examples',
          title: 'Open the examples',
          body: '“Open the examples” opens the Catalogue.lean file in the Workbench. Then use “Connect Lean” and “Sync with Lean”.',
          target: 'library-examples',
        },
        {
          id: 'search',
          title: 'Search all of Mathlib',
          body: 'All the Mathlib theorems are on this computer. Search by name or by English words, read the source, then “Import into the editor”: Lean then confirms the theorem.',
          target: 'library-search',
        },
        {
          id: 'alphabet',
          title: 'The alphabetical index',
          body: 'No typing needed: click a letter, then a topic (for instance P, then Prime) to see its theorems, read their source and import them.',
          target: 'library-alphabet',
        },
        {
          id: 'pattern',
          title: 'Search by statement shape',
          body: 'Describe the shape of a conclusion, for instance “_ + _ = _ + _”: Lean itself looks for the theorems of that shape. It needs a Lean session connected on mathlib-demo.',
          target: 'library-pattern',
        },
        {
          id: 'catalog',
          title: 'The catalogue',
          body: 'Theorems are grouped by domain. Open a domain to read the Mathlib statement of each theorem.',
          target: 'library-catalog',
        },
      ],
    },
    learn: {
      name: 'Fundamentals',
      intro: 'Learn Lean step by step, with examples checked by Lean and corrected exercises.',
      steps: [
        {
          id: 'header',
          title: 'Lean Fundamentals',
          body: 'A tutorial in nine chapters, from the first #eval to proofs by induction and Mathlib. Audience, prerequisites, time and license are given at the top.',
          target: 'learn-header',
        },
        {
          id: 'tested',
          title: 'Checked by Lean',
          body: 'Lean’s answers shown here come from Lean itself. Once Lean is connected, this box compares its version with the examples’.',
          target: 'learn-tested',
        },
        {
          id: 'toc',
          title: 'Contents and progress',
          body: 'A click leads to the chosen chapter. The counter follows the exercises you ticked as solved.',
          target: 'learn-toc',
        },
        {
          id: 'example',
          title: 'A worked example',
          body: 'The code, a button to copy it, then Lean’s exact answer. Words with a dotted underline open the glossary.',
          target: 'learn-first-example',
        },
        {
          id: 'steps',
          title: 'Step by step',
          body: 'In a proof, the arrows show the proof state before each line: the hypotheses, then the goal after ⊢.',
          target: 'learn-first-steps',
        },
      ],
    },
    guides: {
      name: 'Guides',
      intro: 'Read how to prepare a large Lean project before it can be checked.',
      steps: [
        {
          id: 'header',
          title: 'The guides',
          body: 'A guide describes, step by step, how to set up a complex case. It is documentation: the application downloads and compiles nothing.',
          target: 'guides-header',
        },
        {
          id: 'not-run',
          title: 'Guide not run',
          body: 'This notice reminds you that the commands were not run: no Lean verdict is known for this example.',
          target: 'guides-not-run',
        },
        {
          id: 'facts',
          title: 'What the example needs',
          body: 'Lean version, Mathlib commit, number of dependencies: read them before downloading anything.',
          target: 'guides-facts',
        },
        {
          id: 'toc',
          title: 'The contents',
          body: 'A click leads to the chosen step. Each step gives its goal, commands to copy and points to check.',
          target: 'guides-toc',
        },
        {
          id: 'outcomes',
          title: 'Reading the result',
          body: 'What each possible Lean answer means: proof accepted, sorry, added axiom, build error.',
          target: 'guides-outcomes',
        },
      ],
    },
  },
};

export const screenTourTranslations: Record<'fr' | 'en', ScreenTourDictionary> = { fr, en };

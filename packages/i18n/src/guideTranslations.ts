/**
 * Texts of the "Guides" page: an implementation guide for checking a proof
 * that lives in a large external Lean project. The case study is the
 * Fermat's Last Theorem file of the `mathcommunity/oai-math-revised`
 * repository. The facts below were read on GitHub on 2026-12-23; nothing in
 * this guide was run by the application.
 */

export interface GuideCommand {
  caption: string;
  code: string;
}

export interface GuideFact {
  label: string;
  value: string;
}

export interface GuideStep {
  id: string;
  title: string;
  goal: string;
  paragraphs: string[];
  commands?: GuideCommand[];
  checks?: string[];
  warning?: string;
}

export interface GuideOutcome {
  tone: 'ok' | 'warn' | 'bad' | 'neutral';
  result: string;
  meaning: string;
}

export interface GuideDictionary {
  title: string;
  subtitle: string;
  caseTitle: string;
  caseIntro: string[];
  sourceLabel: string;
  sourceUrl: string;
  notRunTitle: string;
  notRunBody: string;
  factsTitle: string;
  factsNote: string;
  facts: GuideFact[];
  stepsTitle: string;
  goalLabel: string;
  commandsLabel: string;
  checksLabel: string;
  copy: string;
  copied: string;
  stepLabel: string;
  contentsLabel: string;
  steps: GuideStep[];
  outcomesTitle: string;
  outcomesIntro: string;
  outcomes: GuideOutcome[];
  limitsTitle: string;
  limits: string[];
}

const SOURCE_URL =
  'https://github.com/mathcommunity/oai-math-revised/blob/main/lean/OAI/NumberTheory/Beal/FermatLastTheorem.lean';

const CLONE = `cd ~/.local/share/LeanVisualLab/workspace
git clone --filter=blob:none --sparse https://github.com/mathcommunity/oai-math-revised.git
cd oai-math-revised
git sparse-checkout set lean/OAI/NumberTheory/Beal lean/ComparatorChallenges`;

const SCAN = `cd ~/.local/share/LeanVisualLab/workspace/oai-math-revised/lean
grep -rnE '^\\s*(axiom|opaque) |sorry|native_decide|implemented_by|@\\[extern' OAI/NumberTheory/Beal
grep -rhE '^(public )?import ' OAI/NumberTheory/Beal | sort -u | grep -vE 'import (Mathlib|OAI\\.NumberTheory\\.Beal)'`;

const TOOLCHAIN = `cat ~/.local/share/LeanVisualLab/workspace/oai-math-revised/lean/lean-toolchain
elan toolchain install leanprover/lean4:v4.34.1`;

const MINIMAL_LAKEFILE = `name = "OAIBeal"
defaultTargets = ["OAI"]

[leanOptions]
autoImplicit = false

[[require]]
name = "mathlib"
git = "https://github.com/leanprover-community/mathlib4.git"
rev = "d13f23b723b8a846827a245b89c10fc7d3f11612"

[[lean_lib]]
name = "OAI"
globs = ["OAI.+"]`;

const CACHE = `cd ~/.local/share/LeanVisualLab/workspace/oai-math-revised/lean
lake exe cache get`;

const BUILD = `cd ~/.local/share/LeanVisualLab/workspace/oai-math-revised/lean
lake build OAI.NumberTheory.Beal.FermatLastTheorem 2>&1 | tee build.log
grep -n "sorry" build.log`;

const CHECK_FILE = `import OAI.NumberTheory.Beal.FermatLastTheorem

#print FermatLastTheorem
#check @OAI.NumberTheory.Beal.fermatLastTheorem
#print axioms OAI.NumberTheory.Beal.fermatLastTheorem`;

const CHECK_RUN = `cd ~/.local/share/LeanVisualLab/workspace/oai-math-revised/lean
lake env lean Check.lean`;

const COMPARATOR = `cd ~/.local/share/LeanVisualLab/workspace/oai-math-revised/lean
lake env comparator ComparatorChallenges/FermatLastTheorem.json`;

export const guideTranslations: Record<'fr' | 'en', GuideDictionary> = {
  fr: {
    title: 'Guides',
    subtitle:
      'Marches à suivre pour les cas qui demandent une préparation avant que Lean puisse vérifier quoi que ce soit.',
    caseTitle:
      'Vérifier une preuve d’un grand projet externe — exemple : le dernier théorème de Fermat',
    caseIntro: [
      'Le fichier FermatLastTheorem.lean du dépôt oai-math-revised ne contient que 6 lignes de preuve. Il ne démontre pas Fermat directement : il le déduit de la conjecture de Beal (BealConjecture.beal_conjecture), dont la preuve occupe 655 fichiers Lean dans le dossier OAI/NumberTheory/Beal.',
      'La conjecture de Beal est un problème ouvert célèbre. Une telle affirmation ne se juge pas à l’œil : c’est le rôle de Lean. Mais avant que Lean puisse répondre, il faut réunir exactement la bonne version de Lean, la bonne version de Mathlib et compiler tout ce dont la preuve dépend.',
      'Ce guide décrit cette préparation étape par étape, puis la façon d’utiliser Lean Visual Lab sur le résultat, et enfin comment lire ce que Lean répond.',
    ],
    sourceLabel: 'Fichier étudié (GitHub) :',
    sourceUrl: SOURCE_URL,
    notRunTitle: 'Guide non exécuté',
    notRunBody:
      'Ces étapes n’ont pas été exécutées sur cet ordinateur : rien n’a été téléchargé ni compilé, et aucun verdict n’est donc connu. Les informations sur le dépôt ont été lues sur GitHub le 23 décembre 2026 et peuvent avoir changé depuis. Seul Lean, une fois la préparation faite, pourra dire si la preuve est acceptée.',
    factsTitle: 'Ce que l’exemple demande',
    factsNote:
      'L’espace disque et la durée de compilation n’ont pas été mesurés pour ce projet. À titre de comparaison, le projet mathlib-demo de l’application occupe environ 8 Go une fois Mathlib téléchargé.',
    facts: [
      { label: 'Preuve du fichier', value: '6 lignes, qui appellent la conjecture de Beal' },
      {
        label: 'Ce dont elle dépend',
        value: '655 fichiers Lean (5,6 Mo de code) dans OAI/NumberTheory/Beal',
      },
      { label: 'Version de Lean', value: 'v4.34.1, épinglée dans lean/lean-toolchain' },
      {
        label: 'Version de Mathlib',
        value: 'commit d13f23b, épinglé dans lean/lakefile.lean',
      },
      {
        label: 'Dépendances du projet complet',
        value: '35 « require » dans le lakefile, 60 paquets dans lake-manifest.json',
      },
      {
        label: 'Taille du dépôt',
        value: 'environ 135 000 fichiers, en majorité dans la bibliothèque Lean',
      },
      {
        label: 'Contrôle prévu par le dépôt',
        value:
          'comparator, avec ComparatorChallenges/FermatLastTheorem.json : 3 axiomes autorisés (propext, Quot.sound, Classical.choice)',
      },
      { label: 'Licence', value: 'Apache-2.0' },
    ],
    stepsTitle: 'Étapes',
    goalLabel: 'Objectif :',
    commandsLabel: 'Commandes',
    checksLabel: 'À vérifier',
    copy: 'Copier',
    copied: 'Copié',
    stepLabel: 'Étape',
    contentsLabel: 'Sommaire',
    steps: [
      {
        id: 'assess',
        title: 'Évaluer avant de télécharger',
        goal: 'Savoir ce que le projet exige, sans rien installer.',
        paragraphs: [
          'Sur GitHub, lisez trois fichiers du dossier lean/ : lean-toolchain (la version de Lean), lakefile.lean (les dépendances et leurs versions) et lake-manifest.json (la liste figée de tout ce que Lake téléchargera).',
          'Repérez aussi le contrôle prévu par les auteurs : ici ComparatorChallenges/FermatLastTheorem.json, qui fixe l’énoncé attendu et les axiomes permis.',
          'Comparez ensuite avec votre machine : les versions de Lean déjà installées et l’espace disque libre.',
        ],
        commands: [
          {
            caption: 'Versions de Lean installées et espace libre',
            code: 'elan toolchain list\ndf -h ~',
          },
        ],
        checks: [
          'La version de Lean demandée (v4.34.1) est-elle déjà installée ?',
          'Reste-t-il plusieurs dizaines de Go libres ?',
          'Avez-vous le temps de laisser l’ordinateur compiler, peut-être plusieurs heures ?',
        ],
      },
      {
        id: 'fetch',
        title: 'Récupérer seulement ce qui sert',
        goal: 'Télécharger le dossier de la preuve sans les 135 000 fichiers du dépôt.',
        paragraphs: [
          'Un clone partiel (« sparse checkout ») ne récupère que les dossiers demandés, plus les fichiers des dossiers qui les contiennent : on obtient ainsi lean-toolchain, lakefile.lean et lake-manifest.json en même temps que le dossier Beal.',
          'Placez le clone dans le dossier de travail de l’application (pour l’application de bureau : ~/.local/share/LeanVisualLab/workspace, ou le dossier indiqué par LEAN_WORKSPACE_ROOT) pour qu’elle le trouve ensuite.',
          'Une fois le code présent, deux recherches rapides donnent des premiers indices, sans rien compiler : les mots qui peuvent affaiblir une preuve (axiom, sorry, native_decide…) et les imports qui sortent de Mathlib et du dossier Beal.',
        ],
        commands: [
          { caption: 'Clone partiel', code: CLONE },
          { caption: 'Premiers indices (lecture seule)', code: SCAN },
        ],
        checks: [
          'La première recherche ne donne qu’un indice : un mot trouvé dans un commentaire ne compte pas, et seul Lean dira quels axiomes la preuve utilise vraiment.',
          'Si la seconde recherche n’affiche rien, la preuve n’importe que Mathlib et son propre dossier : le projet minimal de l’étape 4 est envisageable.',
        ],
      },
      {
        id: 'toolchain',
        title: 'Installer la version exacte de Lean',
        goal: 'Disposer de Lean v4.34.1 sans toucher aux autres versions.',
        paragraphs: [
          'Elan installe automatiquement la version écrite dans lean-toolchain à la première commande lake. L’installer explicitement permet de voir ce qui est téléchargé et de le faire au moment choisi.',
          'Ne modifiez jamais lean-toolchain pour utiliser une version déjà installée : Mathlib et la preuve ont été écrits pour cette version, et le résultat ne vaudrait plus pour le projet publié.',
        ],
        commands: [{ caption: 'Version demandée, puis installation', code: TOOLCHAIN }],
        checks: ['elan toolchain list affiche leanprover/lean4:v4.34.1.'],
      },
      {
        id: 'dependencies',
        title: 'Choisir comment obtenir les dépendances',
        goal: 'Éviter de télécharger 60 paquets quand la preuve n’en utilise qu’un.',
        paragraphs: [
          'Option A, le projet officiel : on garde le lakefile.lean du dépôt. Lake téléchargera les 60 paquets du manifeste (Carleson, sphere-eversion, doc-gen4…), alors que cette preuve n’en importe probablement que Mathlib. C’est la configuration que vise le contrôle comparator des auteurs.',
          'Option B, un projet minimal : un nouveau dossier avec le même lean-toolchain, une copie du dossier OAI/NumberTheory/Beal et un lakefile qui ne demande que Mathlib au même commit, avec la même option autoImplicit = false. Bien plus léger, mais c’est une reconstruction : elle n’est valable que si la seconde recherche de l’étape 2 n’a rien affiché.',
          'Le lakefile minimal ci-dessous est une proposition, pas encore essayée.',
        ],
        commands: [
          { caption: 'lakefile.toml du projet minimal (option B)', code: MINIMAL_LAKEFILE },
        ],
        warning:
          'Un lakefile peut exécuter du code pendant sa lecture par Lake. N’utilisez celui d’un dépôt externe que si vous lui faites confiance : c’est la même règle que l’approbation des projets dans l’application.',
      },
      {
        id: 'cache',
        title: 'Télécharger Mathlib déjà compilée',
        goal: 'Ne pas recompiler Mathlib, ce qui prendrait des heures.',
        paragraphs: [
          'La commande cache de Mathlib télécharge les fichiers compilés (.olean) correspondant exactement au commit demandé. Lake récupère d’abord les sources des dépendances.',
          'C’est l’étape qui demande le plus d’espace disque : prévoyez plusieurs Go.',
        ],
        commands: [{ caption: 'Dépendances et cache de Mathlib', code: CACHE }],
        checks: ['La commande se termine sans erreur et ne compile pas Mathlib elle-même.'],
      },
      {
        id: 'build',
        title: 'Compiler la preuve, hors de l’application',
        goal: 'Faire compiler par Lean les 655 fichiers dont dépend le théorème.',
        paragraphs: [
          'Lake ne compile que ce dont le module demandé a besoin, mais ici cela représente tout le dossier Beal. Lancez la compilation dans un terminal, quand l’ordinateur peut y être consacré : sa durée n’est pas connue d’avance.',
          'Il faut la faire avant d’ouvrir le fichier dans Lean Visual Lab : l’application attend Lean au plus 3 minutes, et l’analyse des dépendances s’arrête aussi après 3 minutes. Avec les fichiers déjà compilés, Lean n’a plus qu’à les charger.',
        ],
        commands: [
          { caption: 'Compilation et recherche de « sorry » dans le journal', code: BUILD },
        ],
        checks: [
          'La compilation se termine sans erreur.',
          "Le journal ne contient aucun avertissement « declaration uses 'sorry' ».",
        ],
      },
      {
        id: 'axioms',
        title: 'Demander à Lean les axiomes utilisés',
        goal: 'Savoir sur quoi la preuve repose réellement.',
        paragraphs: [
          'Créez un fichier Check.lean dans le dossier lean/. Il importe le théorème, affiche la définition de FermatLastTheorem et la liste des axiomes dont dépend la preuve.',
          'C’est la réponse de Lean qui fait foi, pas les recherches de texte de l’étape 2.',
        ],
        commands: [
          { caption: 'Contenu de Check.lean', code: CHECK_FILE },
          { caption: 'Exécution', code: CHECK_RUN },
        ],
        checks: [
          'FermatLastTheorem est bien la définition de Mathlib (module Mathlib.NumberTheory.FLT.Basic), et non une version redéfinie par le projet.',
          'Les axiomes affichés sont exactement propext, Classical.choice et Quot.sound.',
          'Aucun sorryAx, aucun axiome propre au projet, aucun Lean.ofReduceBool.',
        ],
      },
      {
        id: 'comparator',
        title: 'Contrôle officiel avec comparator (facultatif)',
        goal: 'Refaire le contrôle prévu par les auteurs.',
        paragraphs: [
          'comparator vérifie que le théorème prouvé a exactement l’énoncé de référence (ComparatorChallenges/FermatLastTheorem.lean, dont la preuve est un simple sorry) et que seuls les axiomes autorisés sont utilisés.',
          'Il demande trois outils supplémentaires : comparator, landrun et lean4export, à installer et à rendre accessibles dans le PATH. Il se lance sur le projet officiel (option A).',
          'Dans ce fichier de configuration, enable_nanoda vaut false : la preuve n’est pas revérifiée par un second noyau indépendant.',
        ],
        commands: [{ caption: 'Contrôle comparator', code: COMPARATOR }],
        checks: ['comparator termine sans signaler d’écart d’énoncé ni d’axiome interdit.'],
      },
      {
        id: 'app',
        title: 'Explorer la preuve dans Lean Visual Lab',
        goal: 'Voir ce que Lean a observé, étape par étape.',
        paragraphs: [
          'Dans l’Atelier, le projet apparaît dans la liste des projets de l’espace de travail (la recherche descend jusqu’à 4 niveaux de dossiers). Ouvrez-le, puis choisissez « Approuver et autoriser Lean » : sans cette approbation, Lean n’est pas lancé.',
          'Ouvrez OAI/NumberTheory/Beal/FermatLastTheorem.lean, cliquez sur « Connecter Lean », puis sur « Synchroniser avec Lean ». La barre du haut doit indiquer Lean 4.34.1, et le badge « Vérifié par Lean 4 (0 erreur) » n’apparaît qu’une fois Lean arrivé au bout du fichier.',
          'Dans l’Explorateur, choisissez fermatLastTheorem : la carte montre les tactiques (intro, apply, have, rw, exact) et les buts. « Analyser les dépendances » affiche les constantes utilisées et les axiomes ; la bande « Étapes de la validation » indique ce que Lean a confirmé jusqu’au noyau.',
          'Pour remonter la chaîne, ouvrez ensuite GCD.lean (BealConjecture.beal_conjecture), puis Main.lean (OAI.NumberTheory.Beal.conjecture) : chaque fichier a sa propre carte.',
        ],
        checks: [
          'L’analyse des dépendances n’a pas encore été essayée avec Lean 4.34.1 ; si elle répond que cette version n’est pas prise en charge, l’étape 7 reste la référence.',
          'Sur un fichier aussi dépendant, la carte du projet entier peut être très grande : sa fluidité n’a pas été mesurée.',
        ],
      },
    ],
    outcomesTitle: 'Lire le résultat',
    outcomesIntro:
      'Ce que l’on peut conclure dépend uniquement de ce que Lean répond aux étapes 6 à 8 :',
    outcomes: [
      {
        tone: 'ok',
        result:
          'Compilation sans erreur, énoncé de Mathlib, axiomes propext, Classical.choice et Quot.sound uniquement',
        meaning:
          'Lean accepte la preuve. La confiance repose alors sur le noyau de Lean, sur la définition de Mathlib et sur la version utilisée, pas sur l’article qui accompagne le code.',
      },
      {
        tone: 'warn',
        result: 'sorryAx parmi les axiomes',
        meaning: 'La preuve est incomplète : au moins une étape a été admise sans démonstration.',
      },
      {
        tone: 'warn',
        result: 'Un axiome propre au projet',
        meaning: 'Le résultat n’est démontré qu’à condition d’admettre cet axiome.',
      },
      {
        tone: 'warn',
        result: 'Lean.ofReduceBool (native_decide)',
        meaning:
          'Une partie du raisonnement est confiée au code compilé et non au seul noyau : la garantie est plus faible.',
      },
      {
        tone: 'bad',
        result: 'Erreur de compilation',
        meaning:
          'Rien ne peut être conclu. Vérifiez d’abord les versions de Lean et de Mathlib et l’option autoImplicit.',
      },
      {
        tone: 'neutral',
        result: 'Étapes non exécutées',
        meaning: 'Aucune conclusion : c’est l’état actuel de cet exemple dans l’application.',
      },
    ],
    limitsTitle: 'Ce que l’application ne fait pas',
    limits: [
      'Elle ne télécharge pas le dépôt, n’installe pas Lean et ne compile pas le projet : ces étapes restent sous votre contrôle, dans un terminal.',
      'Elle ne remplace pas comparator : elle montre ce que Lean a observé et les axiomes utilisés, sans comparer l’énoncé à une référence.',
      'Elle ne juge pas les mathématiques : un verdict favorable de Lean porte sur l’énoncé formel, tel qu’il est écrit.',
    ],
  },
  en: {
    title: 'Guides',
    subtitle: 'Step-by-step guides for cases that need some setup before Lean can check anything.',
    caseTitle: 'Checking a proof from a large external project — example: Fermat’s Last Theorem',
    caseIntro: [
      'The FermatLastTheorem.lean file of the oai-math-revised repository holds a proof of only 6 lines. It does not prove Fermat directly: it derives it from Beal’s conjecture (BealConjecture.beal_conjecture), whose proof spans 655 Lean files in the OAI/NumberTheory/Beal folder.',
      'Beal’s conjecture is a famous open problem. Such a claim cannot be judged by eye: that is Lean’s job. But before Lean can answer, you need exactly the right version of Lean, the right version of Mathlib, and everything the proof depends on compiled.',
      'This guide describes that setup step by step, then how to use Lean Visual Lab on the result, and finally how to read what Lean answers.',
    ],
    sourceLabel: 'File studied (GitHub):',
    sourceUrl: SOURCE_URL,
    notRunTitle: 'Guide not run',
    notRunBody:
      'These steps were not run on this computer: nothing was downloaded or compiled, so no verdict is known. The facts about the repository were read on GitHub on 23 December 2026 and may have changed since. Only Lean, once the setup is done, can say whether the proof is accepted.',
    factsTitle: 'What the example needs',
    factsNote:
      'Disk space and build time were not measured for this project. For comparison, the app’s mathlib-demo project takes about 8 GB once Mathlib is downloaded.',
    facts: [
      { label: 'Proof in the file', value: '6 lines, which call Beal’s conjecture' },
      {
        label: 'What it depends on',
        value: '655 Lean files (5.6 MB of code) in OAI/NumberTheory/Beal',
      },
      { label: 'Lean version', value: 'v4.34.1, pinned in lean/lean-toolchain' },
      { label: 'Mathlib version', value: 'commit d13f23b, pinned in lean/lakefile.lean' },
      {
        label: 'Dependencies of the whole project',
        value: '35 “require” in the lakefile, 60 packages in lake-manifest.json',
      },
      { label: 'Repository size', value: 'about 135,000 files, mostly in the Lean library' },
      {
        label: 'Check planned by the repository',
        value:
          'comparator, with ComparatorChallenges/FermatLastTheorem.json: 3 allowed axioms (propext, Quot.sound, Classical.choice)',
      },
      { label: 'Licence', value: 'Apache-2.0' },
    ],
    stepsTitle: 'Steps',
    goalLabel: 'Goal:',
    commandsLabel: 'Commands',
    checksLabel: 'To check',
    copy: 'Copy',
    copied: 'Copied',
    stepLabel: 'Step',
    contentsLabel: 'Contents',
    steps: [
      {
        id: 'assess',
        title: 'Assess before downloading',
        goal: 'Know what the project requires, without installing anything.',
        paragraphs: [
          'On GitHub, read three files of the lean/ folder: lean-toolchain (the Lean version), lakefile.lean (the dependencies and their versions) and lake-manifest.json (the frozen list of everything Lake will download).',
          'Also find the check planned by the authors: here ComparatorChallenges/FermatLastTheorem.json, which sets the expected statement and the allowed axioms.',
          'Then compare with your machine: the Lean versions already installed and the free disk space.',
        ],
        commands: [
          {
            caption: 'Installed Lean versions and free space',
            code: 'elan toolchain list\ndf -h ~',
          },
        ],
        checks: [
          'Is the requested Lean version (v4.34.1) already installed?',
          'Are several tens of GB free?',
          'Can you leave the computer compiling, perhaps for several hours?',
        ],
      },
      {
        id: 'fetch',
        title: 'Fetch only what is needed',
        goal: 'Download the proof’s folder without the 135,000 files of the repository.',
        paragraphs: [
          'A sparse checkout fetches only the folders you ask for, plus the files of the folders that contain them: you get lean-toolchain, lakefile.lean and lake-manifest.json together with the Beal folder.',
          'Put the clone in the app’s workspace folder (for the desktop app: ~/.local/share/LeanVisualLab/workspace, or the folder set by LEAN_WORKSPACE_ROOT) so that the app finds it later.',
          'Once the code is there, two quick searches give first hints without compiling anything: the words that can weaken a proof (axiom, sorry, native_decide…) and the imports that go beyond Mathlib and the Beal folder.',
        ],
        commands: [
          { caption: 'Sparse clone', code: CLONE },
          { caption: 'First hints (read only)', code: SCAN },
        ],
        checks: [
          'The first search is only a hint: a word found in a comment does not count, and only Lean will say which axioms the proof really uses.',
          'If the second search prints nothing, the proof imports only Mathlib and its own folder: the minimal project of step 4 is an option.',
        ],
      },
      {
        id: 'toolchain',
        title: 'Install the exact Lean version',
        goal: 'Have Lean v4.34.1 without touching the other versions.',
        paragraphs: [
          'Elan installs the version written in lean-toolchain automatically at the first lake command. Installing it explicitly lets you see what is downloaded and do it when you choose.',
          'Never edit lean-toolchain to use a version you already have: Mathlib and the proof were written for this version, and the result would no longer hold for the published project.',
        ],
        commands: [{ caption: 'Requested version, then install', code: TOOLCHAIN }],
        checks: ['elan toolchain list shows leanprover/lean4:v4.34.1.'],
      },
      {
        id: 'dependencies',
        title: 'Choose how to get the dependencies',
        goal: 'Avoid downloading 60 packages when the proof uses one.',
        paragraphs: [
          'Option A, the official project: keep the repository’s lakefile.lean. Lake will download the 60 packages of the manifest (Carleson, sphere-eversion, doc-gen4…), although this proof probably imports only Mathlib. This is the setup the authors’ comparator check expects.',
          'Option B, a minimal project: a new folder with the same lean-toolchain, a copy of the OAI/NumberTheory/Beal folder and a lakefile that asks only for Mathlib at the same commit, with the same autoImplicit = false option. Much lighter, but it is a rebuild: it is valid only if the second search of step 2 printed nothing.',
          'The minimal lakefile below is a proposal, not yet tried.',
        ],
        commands: [
          { caption: 'lakefile.toml of the minimal project (option B)', code: MINIMAL_LAKEFILE },
        ],
        warning:
          'A lakefile can run code while Lake reads it. Use one from an external repository only if you trust it: the same rule as approving projects in the app.',
      },
      {
        id: 'cache',
        title: 'Download a compiled Mathlib',
        goal: 'Not recompile Mathlib, which would take hours.',
        paragraphs: [
          'Mathlib’s cache command downloads the compiled files (.olean) matching exactly the requested commit. Lake first fetches the sources of the dependencies.',
          'This is the step that needs the most disk space: plan for several GB.',
        ],
        commands: [{ caption: 'Dependencies and Mathlib cache', code: CACHE }],
        checks: ['The command ends without error and does not compile Mathlib itself.'],
      },
      {
        id: 'build',
        title: 'Build the proof, outside the app',
        goal: 'Have Lean compile the 655 files the theorem depends on.',
        paragraphs: [
          'Lake compiles only what the requested module needs, but here that is the whole Beal folder. Run the build in a terminal when the computer can be dedicated to it: how long it takes is not known in advance.',
          'Do it before opening the file in Lean Visual Lab: the app waits for Lean at most 3 minutes, and the dependency analysis also stops after 3 minutes. With the files already compiled, Lean only has to load them.',
        ],
        commands: [{ caption: 'Build, then look for “sorry” in the log', code: BUILD }],
        checks: [
          'The build ends without error.',
          "The log has no “declaration uses 'sorry'” warning.",
        ],
      },
      {
        id: 'axioms',
        title: 'Ask Lean which axioms are used',
        goal: 'Know what the proof really rests on.',
        paragraphs: [
          'Create a Check.lean file in the lean/ folder. It imports the theorem, prints the definition of FermatLastTheorem and the list of axioms the proof depends on.',
          'Lean’s answer is what counts, not the text searches of step 2.',
        ],
        commands: [
          { caption: 'Content of Check.lean', code: CHECK_FILE },
          { caption: 'Run', code: CHECK_RUN },
        ],
        checks: [
          'FermatLastTheorem is Mathlib’s definition (module Mathlib.NumberTheory.FLT.Basic), not a version redefined by the project.',
          'The axioms printed are exactly propext, Classical.choice and Quot.sound.',
          'No sorryAx, no axiom of the project’s own, no Lean.ofReduceBool.',
        ],
      },
      {
        id: 'comparator',
        title: 'Official check with comparator (optional)',
        goal: 'Run the check planned by the authors.',
        paragraphs: [
          'comparator checks that the proved theorem has exactly the reference statement (ComparatorChallenges/FermatLastTheorem.lean, whose proof is a plain sorry) and that only the allowed axioms are used.',
          'It needs three more tools: comparator, landrun and lean4export, installed and available on the PATH. It runs on the official project (option A).',
          'In this configuration file, enable_nanoda is false: the proof is not checked again by a second, independent kernel.',
        ],
        commands: [{ caption: 'comparator check', code: COMPARATOR }],
        checks: ['comparator ends without reporting a statement mismatch or a forbidden axiom.'],
      },
      {
        id: 'app',
        title: 'Explore the proof in Lean Visual Lab',
        goal: 'See what Lean observed, step by step.',
        paragraphs: [
          'In the Workbench, the project appears in the list of workspace projects (the search goes down 4 folder levels). Open it, then choose “Trust & Allow Lean”: without this approval, Lean is not started.',
          'Open OAI/NumberTheory/Beal/FermatLastTheorem.lean, click “Connect Lean”, then “Sync with Lean”. The top bar should show Lean 4.34.1, and the “Verified by Lean 4 (0 errors)” badge appears only once Lean has reached the end of the file.',
          'In the Explorer, choose fermatLastTheorem: the map shows the tactics (intro, apply, have, rw, exact) and the goals. “Analyse dependencies” shows the constants used and the axioms; the “Validation stages” band shows what Lean confirmed, up to the kernel.',
          'To go up the chain, then open GCD.lean (BealConjecture.beal_conjecture), then Main.lean (OAI.NumberTheory.Beal.conjecture): each file has its own map.',
        ],
        checks: [
          'The dependency analysis has not been tried with Lean 4.34.1 yet; if it answers that this version is not supported, step 7 remains the reference.',
          'For a file with so many dependencies, the map of the whole project can be very large: how smooth it is has not been measured.',
        ],
      },
    ],
    outcomesTitle: 'Reading the result',
    outcomesIntro: 'What can be concluded depends only on what Lean answers in steps 6 to 8:',
    outcomes: [
      {
        tone: 'ok',
        result:
          'Build without error, Mathlib’s statement, only the propext, Classical.choice and Quot.sound axioms',
        meaning:
          'Lean accepts the proof. Trust then rests on Lean’s kernel, on Mathlib’s definition and on the version used, not on the paper that comes with the code.',
      },
      {
        tone: 'warn',
        result: 'sorryAx among the axioms',
        meaning: 'The proof is incomplete: at least one step was admitted without proof.',
      },
      {
        tone: 'warn',
        result: 'An axiom of the project’s own',
        meaning: 'The result is proved only if that axiom is admitted.',
      },
      {
        tone: 'warn',
        result: 'Lean.ofReduceBool (native_decide)',
        meaning:
          'Part of the reasoning is left to compiled code and not to the kernel alone: the guarantee is weaker.',
      },
      {
        tone: 'bad',
        result: 'Build error',
        meaning:
          'Nothing can be concluded. First check the Lean and Mathlib versions and the autoImplicit option.',
      },
      {
        tone: 'neutral',
        result: 'Steps not run',
        meaning: 'No conclusion: this is the current state of this example in the app.',
      },
    ],
    limitsTitle: 'What the app does not do',
    limits: [
      'It does not download the repository, install Lean or build the project: these steps stay under your control, in a terminal.',
      'It does not replace comparator: it shows what Lean observed and the axioms used, without comparing the statement with a reference.',
      'It does not judge the mathematics: a favourable verdict from Lean is about the formal statement, as written.',
    ],
  },
};

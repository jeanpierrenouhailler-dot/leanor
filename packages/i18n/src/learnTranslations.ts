/**
 * Texts of the "Lean fundamentals" page: a progressive written tutorial with
 * worked examples and corrected exercises, for Lean 4 and Mathlib 4.
 *
 * The Lean code lives in learnExamples.ts and Lean's answers in
 * learnRecorded.json (both checked by `npm run tutorial:check`). In texts,
 * `code` is shown as code and [[id|label]] links to the glossary entry `id`
 * ([[id]] alone shows the entry's term).
 */
import type { GlossaryEntry } from './translations';

export type LearnBlock =
  | { kind: 'p'; text: string }
  | { kind: 'list'; items: string[]; ordered?: boolean }
  | { kind: 'table'; head: string[]; rows: string[][] }
  | { kind: 'note'; tone: 'info' | 'tip' | 'warn'; title: string; text: string }
  | {
      kind: 'example';
      id: string;
      title: string;
      intro?: string;
      /** One comment per recorded proof state, in the order of the lines. */
      steps?: string[];
      after?: string;
    }
  | {
      kind: 'exercise';
      id: string;
      solution: string;
      title: string;
      level: 1 | 2 | 3;
      statement: string;
      hint: string;
      steps?: string[];
      reasoning: string[];
    }
  | { kind: 'pitfall'; id: string; title: string; why: string; fix: string };

export interface LearnChapter {
  id: string;
  title: string;
  /** "After this chapter, you will know how to…" */
  outcomes: string[];
  minutes: number;
  blocks: LearnBlock[];
}

export interface LearnDictionary {
  title: string;
  subtitle: string;
  kindLabel: string;
  facts: { label: string; value: string }[];
  testedTitle: string;
  testedBody: string;
  versionSame: string;
  versionDifferent: string;
  versionUnknown: string;
  updateTitle: string;
  updateBody: string;
  contentsLabel: string;
  progressLabel: string;
  chapterLabel: string;
  minutesLabel: string;
  outcomesLabel: string;
  copy: string;
  copied: string;
  leanAnswer: string;
  leanSilent: string;
  leanRejects: string;
  leanSorry: string;
  stepByStep: string;
  stepLabel: string;
  stepBefore: string;
  stepPrevious: string;
  stepNext: string;
  stepDone: string;
  stepDoneBody: string;
  hintShow: string;
  hintHide: string;
  solutionShow: string;
  solutionHide: string;
  reasoningLabel: string;
  levelLabel: string;
  levels: Record<1 | 2 | 3, string>;
  markDone: string;
  done: string;
  pitfallWhy: string;
  pitfallFix: string;
  glossaryLinkTitle: string;
  exampleOf: string;
  chapters: LearnChapter[];
}

const fr: LearnDictionary = {
  title: 'Les Fondamentaux de Lean',
  subtitle:
    'Un tutoriel écrit et progressif, avec des exemples résolus et des exercices corrigés, pour apprendre Lean 4 comme assistant de preuve formelle : de la première ligne de code à la première preuve par récurrence, puis à Mathlib.',
  kindLabel: 'Tutoriel écrit progressif · exemples résolus · exercices corrigés',
  facts: [
    {
      label: 'Public',
      value:
        'Mathématiciens, informaticiens, ingénieurs, étudiants : toute personne qui veut écrire des énoncés et des preuves vérifiés par une machine.',
    },
    {
      label: 'Prérequis',
      value:
        'Aucun en Lean. Utiles : la logique de base (et, ou, implique, pour tout, il existe) et l’habitude d’un langage de programmation. Le reste est expliqué.',
    },
    {
      label: 'Durée',
      value: 'Environ 10 heures : 4 h de lecture, 6 h de pratique et d’exercices.',
    },
    {
      label: 'Version',
      value: 'Lean 4 et Mathlib 4 (Lean 3 est obsolète depuis la migration de la communauté).',
    },
    { label: 'Licence', value: 'MIT, comme le reste de Lean Visual Lab.' },
  ],
  testedTitle: 'Chaque exemple a été vérifié par Lean',
  testedBody:
    'Les exemples, les réponses de Lean et les états de preuve affichés ici ne sont pas écrits à la main : ils viennent de Lean lui-même, qui a compilé chaque exemple le {date} (Lean {lean}, Mathlib {mathlib}). Les mêmes fichiers forment le projet Lean lean/examples/fundamentals du dépôt.',
  versionSame:
    'Votre session Lean utilise la même version : vous devriez obtenir les mêmes réponses.',
  versionDifferent:
    'Votre session Lean utilise Lean {version}. Les exemples ont été vérifiés avec Lean {lean} : la plupart fonctionneront à l’identique, mais un message ou un nom peut différer (Lean évolue vite).',
  versionUnknown:
    'Connectez Lean (bouton en haut à droite) pour comparer sa version avec celle des exemples.',
  updateTitle: 'Mise à jour',
  updateBody:
    'Quand Lean ou Mathlib change de version, la commande npm run tutorial:check recompile tous les exemples et signale ceux dont la réponse a changé ; npm run tutorial:check -- --record enregistre ensuite les nouvelles réponses de Lean, et npm run tutorial:export régénère le projet Lean.',
  contentsLabel: 'Sommaire',
  progressLabel: 'exercices réussis',
  chapterLabel: 'Chapitre',
  minutesLabel: 'min',
  outcomesLabel: 'À la fin de ce chapitre, vous saurez :',
  copy: 'Copier',
  copied: 'Copié',
  leanAnswer: 'Réponse de Lean',
  leanSilent: 'Lean n’affiche rien : le fichier est accepté, sans erreur.',
  leanRejects: 'Lean refuse ce code. Son message :',
  leanSorry: 'Lean accepte le fichier mais signale le trou laissé par sorry :',
  stepByStep: 'Pas à pas : l’état de la preuve',
  stepLabel: 'Étape',
  stepBefore: 'Avant la ligne',
  stepPrevious: 'Étape précédente',
  stepNext: 'Étape suivante',
  stepDone: 'Aucun but restant',
  stepDoneBody: 'Après la dernière ligne, il ne reste rien à prouver : Lean accepte la preuve.',
  hintShow: 'Afficher un indice',
  hintHide: 'Masquer l’indice',
  solutionShow: 'Voir le corrigé',
  solutionHide: 'Masquer le corrigé',
  reasoningLabel: 'Le raisonnement',
  levelLabel: 'Niveau :',
  levels: { 1: 'facile', 2: 'moyen', 3: 'difficile' },
  markDone: 'Je l’ai réussi',
  done: 'Réussi',
  pitfallWhy: 'Pourquoi',
  pitfallFix: 'Que faire',
  glossaryLinkTitle: 'Voir dans le glossaire',
  exampleOf: 'Exemple',
  chapters: [
    {
      id: 'intro',
      title: 'Introduction et prérequis',
      minutes: 20,
      outcomes: [
        'dire ce qu’est Lean et ce qu’il garantit (et ne garantit pas) ;',
        'savoir pourquoi ce tutoriel cible Lean 4 et Mathlib 4 ;',
        'connaître le fil rouge et le chemin du tutoriel.',
      ],
      blocks: [
        {
          kind: 'p',
          text: '[[lean4|Lean]] est à la fois un langage de programmation fonctionnel et un assistant de preuve. On y écrit des définitions, des énoncés mathématiques et leurs preuves ; Lean vérifie chaque étape. Une preuve acceptée l’est parce que son [[kernel|noyau]], un petit programme de vérification, l’a contrôlée, pas parce qu’on fait confiance à son auteur.',
        },
        {
          kind: 'p',
          text: 'Un fichier Lean (`.lean`) est du texte UTF-8, écrit dans la grammaire de Lean. Il contient des commandes : `import` (ce que le fichier utilise), `namespace` (un préfixe pour les noms), `def` (une définition), `theorem` (un énoncé et sa preuve), `#eval` (calculer), `#check` (afficher un type).',
        },
        {
          kind: 'table',
          head: ['Vous êtes…', 'Ce que Lean vous apporte'],
          rows: [
            [
              'mathématicien·ne',
              'des preuves vérifiées jusqu’au dernier détail, et Mathlib, une bibliothèque de près de 190 000 théorèmes et lemmes',
            ],
            [
              'informaticien·ne',
              'un langage fonctionnel typé où l’on prouve que les programmes font ce qu’ils annoncent',
            ],
            [
              'ingénieur·e',
              'la spécification et la vérification formelles (algorithmes, protocoles, calculs)',
            ],
            [
              'étudiant·e',
              'un correcteur infatigable qui dit exactement ce qui manque dans un raisonnement',
            ],
          ],
        },
        {
          kind: 'p',
          text: 'Connaissances préalables utiles, sans être obligatoires : la logique formelle (connecteurs, quantificateurs), la programmation fonctionnelle (fonctions, récursion, pas de variables modifiables), et une idée de la théorie des types (chaque objet a un type). Le chapitre 4 reprend tout cela pas à pas. La récurrence mathématique aide pour le chapitre 5.',
        },
        {
          kind: 'note',
          tone: 'info',
          title: 'Pourquoi Lean 4, et pas Lean 3',
          text: 'Lean 3 n’est plus maintenu : la communauté a porté Mathlib vers Lean 4 (le portage s’est achevé en 2023), et tous les outils actuels visent Lean 4. Les tutoriels et réponses en ligne écrits pour Lean 3 (avec `begin … end`, `refl`, `nat`) ne fonctionnent plus : le chapitre 9 montre ce que Lean 4 répond à ce code. Lean 4 est aussi un vrai langage de programmation, compilé, dans lequel Lean lui-même est écrit.',
        },
        {
          kind: 'p',
          text: 'Le fil rouge : au fil des chapitres, vous construisez une petite bibliothèque `Fondamentaux` de fonctions sur les nombres et les listes (`double`, `carre`, `somme`, `retourner`, un type `Point`) et des théorèmes qui les concernent. Chaque chapitre y ajoute une pièce ; le chapitre 7 vous fait prouver ses propriétés vous-même.',
        },
        {
          kind: 'list',
          ordered: true,
          items: [
            'Introduction et prérequis (ce chapitre)',
            'Installation et configuration',
            'Premiers pas : Hello World, #eval, def, theorem, example, types de base',
            'Les fondamentaux du langage : fonctions, structures, classes, Prop et Type, logique',
            'Les preuves, le cœur de Lean : tactiques, état de la preuve, récurrence, cas',
            'Mathlib : chercher un lemme, théorèmes classiques, contribuer',
            'Exercices progressifs avec corrigés',
            'Aller plus loin : programmation, effets, métaprogrammation, automatisation, ressources',
            'Erreurs fréquentes et pourquoi Lean est exigeant',
          ],
        },
        {
          kind: 'note',
          tone: 'tip',
          title: 'Comment lire ce tutoriel',
          text: 'Chaque exemple montre le code, puis la réponse exacte de Lean. Les preuves ont un mode « Pas à pas » qui affiche le but avant chaque ligne. Tapez les exemples vous-même plutôt que de les copier : c’est en écrivant que la syntaxe s’apprend. Les mots soulignés en pointillés renvoient au glossaire.',
        },
      ],
    },
    {
      id: 'install',
      title: 'Installation et configuration',
      minutes: 30,
      outcomes: [
        'installer Lean Visual Lab (.deb) et Lean 4 sous Linux ;',
        'savoir quelle place disque et quelle mémoire prévoir ;',
        'essayer un exemple du tutoriel sur votre machine.',
      ],
      blocks: [
        {
          kind: 'p',
          text: 'Lean Visual Lab s’installe sous Linux (Debian, Ubuntu et dérivés) avec un paquet `.deb`. L’application ne contient pas Lean : elle pilote le vrai Lean installé sur la machine par [[elan|elan]], le gestionnaire de versions de Lean.',
        },
        {
          kind: 'table',
          head: ['Élément', 'Place disque mesurée', 'Rôle'],
          rows: [
            [
              'Lean Visual Lab (paquet .deb)',
              'environ 4 Mo téléchargés, 15 Mo installés',
              'l’interface et son service local',
            ],
            [
              'Node.js 22 ou plus',
              'environ 130 Mo',
              'fait tourner le service local de l’application',
            ],
            [
              'Une version de Lean (toolchain)',
              '3,3 Go (Lean 4.37.0-rc2)',
              'compilateur, serveur de langage, lake ; chaque version installée en ajoute autant',
            ],
            [
              'Mathlib (projet mathlib-demo)',
              '8,1 Go (dont 7,3 Go pour Mathlib)',
              'les sources et les fichiers compilés de Mathlib et de ses dépendances',
            ],
          ],
        },
        {
          kind: 'table',
          head: ['Usage', 'Mémoire vive', 'Disque libre'],
          rows: [
            [
              'chapitres 3 à 5 et 7 (sans Mathlib)',
              '4 Go suffisent (un fichier simple : environ 300 Mo pour Lean)',
              '5 Go',
            ],
            [
              'chapitre 6 et exemples Mathlib',
              '8 Go au minimum, 16 Go conseillés (un fichier « import Mathlib » : environ 4,4 Go au pic)',
              '15 Go',
            ],
            [
              'recherche par forme d’énoncé (#find) dans la Bibliothèque',
              '16 Go conseillés (environ 8 à 9 Go pour le processus de recherche)',
              '15 Go',
            ],
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          title: 'D’où viennent ces chiffres',
          text: 'Mesurés le 24 décembre 2026 sur la machine de développement (Debian 13) : taille des dossiers ~/.elan/toolchains et mathlib-demo/.lake, mémoire maximale de Lean en compilant un exemple de ce tutoriel. Ils varient selon les versions.',
        },
        {
          kind: 'list',
          ordered: true,
          items: [
            'Installez elan (et avec lui Lean), en suivant la page officielle d’installation (lean-lang.org, rubrique Install). Elan installe les commandes `lean`, `lake` et `elan` dans `~/.elan/bin`.',
            'Installez Node.js 22 ou plus, depuis votre gestionnaire de paquets ou nodejs.org.',
            'Installez Lean Visual Lab : `sudo apt install ./Lean.Visual.Lab_<version>_amd64.deb`. Le paquet dépend de `libwebkit2gtk-4.1-0` et `libgtk-3-0`, qu’apt installe au besoin.',
            'Lancez l’application, puis cliquez sur « Connecter Lean » : elle démarre Lean sur le projet de démonstration. Paramètres › État du système indique les outils trouvés et leurs versions.',
            'Pour Mathlib, ouvrez la Bibliothèque et cliquez sur le bouton de préparation : l’application crée le projet mathlib-demo et télécharge Mathlib et son cache (plusieurs Go, une seule fois).',
          ],
        },
        {
          kind: 'p',
          text: 'Pour essayer un exemple : dans la Bibliothèque, « Ouvrir les exemples » ouvre le fichier `MathlibDemo/Catalogue.lean` du projet mathlib-demo dans l’Espace de travail. Passez en mode Édition, collez l’exemple à la fin du fichier (sans répéter la ligne `import Mathlib`, qui doit rester la première), puis « Synchroniser avec Lean ». Lean répond sous l’éditeur. N’enregistrez pas si vous voulez garder le fichier d’origine.',
        },
        {
          kind: 'note',
          tone: 'warn',
          title: 'Dans un fichier qui importe Mathlib, Lean écrit ℕ au lieu de Nat',
          text: 'Mathlib ajoute des notations : Lean affiche alors `ℕ` pour `Nat`, `ℤ` pour `Int`. Les réponses montrées ici, pour les chapitres sans Mathlib, ont été obtenues sans `import Mathlib`. Le sens est le même.',
        },
        {
          kind: 'p',
          text: 'Pour travailler hors de l’application, le dossier `lean/examples/fundamentals` du dépôt est un projet Lean complet : un fichier `lakefile.lean`, un fichier `lean-toolchain` (la version de Lean), et un fichier par exemple. Dans ce dossier, `lake exe cache get` puis `lake build` compilent tout (en téléchargeant Mathlib). Un éditeur avec l’extension Lean 4, comme VS Code, affiche alors les buts en direct.',
        },
      ],
    },
    {
      id: 'first-steps',
      title: 'Premiers pas',
      minutes: 45,
      outcomes: [
        'lire la structure d’un fichier Lean, de son début à sa fin ;',
        'calculer avec #eval et afficher un type avec #check ;',
        'distinguer def, theorem et example ;',
        'utiliser Nat, Int, Bool, String et List.',
      ],
      blocks: [
        {
          kind: 'p',
          text: 'Voici un fichier Lean complet. Au début : les `import` éventuels (toujours en premier), puis un commentaire de module `/-! … -/`. Au milieu : des commandes, une par déclaration. À la fin : rien d’obligatoire, sauf refermer chaque `namespace` ou `section` ouvert par un `end` du même nom.',
        },
        {
          kind: 'example',
          id: 'anatomy',
          title: 'L’anatomie d’un fichier',
          after:
            'Le `namespace` fait que `double` s’appelle en réalité `Fondamentaux.double`. Le commentaire `/-- … -/` juste avant une déclaration est sa [[docstring|docstring]]. `--` commence un commentaire jusqu’à la fin de la ligne. Il n’y a pas de point-virgule : un retour à la ligne termine la commande, et l’indentation compte dans les preuves.',
        },
        {
          kind: 'example',
          id: 'hello',
          title: 'Hello World avec #eval',
          intro:
            '[[eval|#eval]] demande à Lean de calculer une expression et d’afficher le résultat. C’est le « Hello World » de Lean : pas besoin de programme principal.',
          after:
            'Les chaînes s’affichent entre guillemets. `s!"…{x}…"` insère une valeur dans une chaîne (interpolation).',
        },
        {
          kind: 'example',
          id: 'check',
          title: 'Demander un type avec #check',
          intro:
            '[[check|#check]] n’exécute rien : il affiche le type d’une expression. En Lean, tout a un type, y compris les types eux-mêmes et les théorèmes.',
          after:
            '`Nat → Nat` se lit « fonction qui prend un Nat et rend un Nat ». Le type de `Nat.add_comm` est un énoncé : « pour tous n et m, n + m = m + n ». Un théorème est une valeur dont le type est l’énoncé qu’il prouve.',
        },
        {
          kind: 'example',
          id: 'defTheoremExample',
          title: 'def, theorem et example',
          intro:
            'Trois façons de déclarer quelque chose. [[def|def]] définit une valeur ou une fonction ; [[theorem|theorem]] énonce une propriété et la prouve, sous un nom réutilisable ; [[example|example]] prouve sans donner de nom (pour s’exercer ou tester).',
          after:
            'La syntaxe est toujours la même : `mot-clé nom (arguments) : type := valeur`. Pour un théorème, le type est l’énoncé et la valeur est la preuve. Ici, `rfl` suffit car `carre 2` se calcule en `4`.',
        },
        {
          kind: 'example',
          id: 'baseTypes',
          title: 'Les types de base : Nat, Int, Bool, String, List',
          intro:
            '`Nat` (aussi noté ℕ) : les entiers naturels 0, 1, 2… ; `Int` (ℤ) : les entiers relatifs ; `Bool` : `true` ou `false` ; `String` : le texte ; `List α` : une liste d’éléments de type α.',
          after:
            'Attention aux deux pièges visibles ici : la division de `Nat` est entière (7 / 2 vaut 3) et la soustraction de `Nat` s’arrête à 0 (5 − 8 vaut 0, car il n’y a pas de négatif dans `Nat`). Avec `Int`, 5 − 8 vaut bien −3. `(5 : Int)` force le type d’une expression.',
        },
        {
          kind: 'note',
          tone: 'tip',
          title: 'Fil rouge',
          text: 'La bibliothèque `Fondamentaux` contient maintenant `double` et `carre`, avec leurs premiers théorèmes `double_zero` et `carre_deux`.',
        },
      ],
    },
    {
      id: 'language',
      title: 'Les fondamentaux du langage',
      minutes: 60,
      outcomes: [
        'écrire des fonctions, avec arguments explicites et implicites ;',
        'utiliser List, Option, Prod et Sigma ;',
        'définir une structure, une classe et ses instances ;',
        'expliquer la différence entre Prop et Type ;',
        'écrire ∀, ∃, →, ↔, ¬, ∧, ∨ et leurs preuves les plus simples.',
      ],
      blocks: [
        {
          kind: 'example',
          id: 'functions',
          title: 'Types et fonctions',
          intro:
            'Une fonction se définit avec `def`, ses arguments entre parenthèses avec leur type, puis le type du résultat. `fun x => …` écrit une fonction sans nom (une lambda).',
          after:
            'Une fonction à deux arguments est en fait une fonction qui rend une fonction : `ajouter 10` a pour type `Nat → Nat`. C’est l’application partielle. On écrit `f x`, sans parenthèses autour de l’argument.',
        },
        {
          kind: 'example',
          id: 'implicitArgs',
          title: 'Arguments implicites',
          intro:
            'Un argument entre accolades `{α : Type}` est [[implicit|implicite]] : Lean le devine à partir des autres arguments. `@identite` montre la fonction avec tous ses arguments.',
        },
        {
          kind: 'example',
          id: 'dataStructures',
          title: 'Structures de données : List, Option, Prod, Sigma',
          intro:
            '[[list|List]], [[option|Option]] et [[prod|Prod]] sont les structures de données de base. `Option` remplace la valeur « null » des autres langages : une fonction qui peut échouer rend `none` ou `some v`.',
          after:
            'Le Sigma `(n : Nat) × Fin (n + 1)` est un couple dont le second élément est un nombre plus petit que n + 1 : son type dépend de la première valeur. C’est un premier exemple de type dépendant, la grande force de Lean.',
        },
        {
          kind: 'example',
          id: 'structures',
          title: 'Structures',
          intro:
            'Une [[structure|structure]] regroupe des champs nommés. `deriving Repr` demande à Lean de savoir l’afficher (sinon `#eval` refuse, voir chapitre 9).',
          after:
            '`⟨3, -4⟩` (chevrons, tapés \\< et \\>) construit une structure sans nommer les champs. Une fonction nommée `Point.add` s’appelle aussi `p.add p` : c’est la notation pointée.',
        },
        {
          kind: 'example',
          id: 'classes',
          title: 'Classes et instances',
          intro:
            'Une [[class|classe]] décrit une opération que plusieurs types peuvent fournir ; une instance la fournit pour un type donné. C’est ainsi que `+` fonctionne pour `Nat`, `Int`, `ℝ`… et pour votre `Point`.',
          after:
            'Lean choisit l’instance tout seul, d’après le type : c’est la résolution d’instances. Quand il n’en trouve pas, il le dit (« failed to synthesize »), voir chapitre 9.',
        },
        {
          kind: 'example',
          id: 'propVsType',
          title: 'Prop et Type',
          intro:
            'C’est l’idée centrale de Lean : les énoncés sont des types, et leurs preuves sont des valeurs de ces types. [[propNat|Prop]] est le type des énoncés ; [[type|Type]] est le type des données.',
          after:
            '`2 + 2 = 4` est un énoncé (de type `Prop`) ; `deux_deux` en est une preuve (de type `2 + 2 = 4`). `Prop` et `Type` ont eux-mêmes un type : `Type` vit dans `Type 1`, et ainsi de suite. Ce sont les [[universe|univers]], qui évitent les paradoxes. Un `Bool` est un résultat de calcul ; une `Prop` est un énoncé qu’on prouve, même quand on ne peut pas le calculer. `decide` fait le pont quand l’énoncé est calculable.',
        },
        {
          kind: 'table',
          head: ['', 'Prop', 'Type'],
          rows: [
            ['Ce que c’est', 'un énoncé', 'un type de données'],
            ['Exemples', '`2 + 2 = 4`, `∀ n, n + 0 = n`', '`Nat`, `String`, `List Nat`'],
            ['Ses valeurs', 'des preuves', 'des données : 3, "abc", [1, 2]'],
            [
              'On compare deux valeurs ?',
              'non : deux preuves du même énoncé sont considérées égales',
              'oui',
            ],
            ['Déclaré avec', '`theorem`, `example`', '`def`'],
          ],
        },
        {
          kind: 'example',
          id: 'quantifiers',
          title: 'Quantificateurs : ∀ et ∃',
          intro:
            '[[forall|∀]] (« pour tout », tapé \\forall) et [[exists|∃]] (« il existe », \\exists). Prouver un ∀, c’est donner une fonction qui construit une preuve pour chaque valeur ; prouver un ∃, c’est donner un témoin et la preuve qu’il convient.',
        },
        {
          kind: 'example',
          id: 'logic',
          title: 'Implication, équivalence, négation',
          intro:
            'Les connecteurs logiques sont des types comme les autres. [[implication|→]] est le type des fonctions ; ∧ (\\and) est un couple de preuves ; ∨ (\\or) en est une des deux ; [[iff|↔]] (\\iff) est une paire d’implications ; [[not|¬]] (\\not) P signifie « P → False ».',
          after:
            '`variable (P Q : Prop)` déclare des variables valables pour toute la suite du fichier (ou de la `section`). Cette façon d’écrire des preuves directement comme des valeurs s’appelle le [[term-mode|mode terme]]. Le chapitre suivant présente le mode tactique, plus confortable pour les preuves longues.',
        },
        {
          kind: 'note',
          tone: 'tip',
          title: 'Taper les symboles',
          text: 'Dans l’éditeur de Lean, une barre oblique inverse suivie d’un nom donne un symbole : \\forall → ∀, \\exists → ∃, \\to → →, \\iff → ↔, \\not → ¬, \\and → ∧, \\or → ∨, \\N → ℕ, \\R → ℝ, \\< → ⟨, \\> → ⟩, \\l → ←, \\. → ·, \\1 → ₁.',
        },
        {
          kind: 'note',
          tone: 'tip',
          title: 'Fil rouge',
          text: 'La bibliothèque gagne le type `Point` (avec son addition, par une instance de `Add`) et la fonction `diviser`, qui rend une `Option`.',
        },
      ],
    },
    {
      id: 'proofs',
      title: 'Les preuves, le cœur de Lean',
      minutes: 90,
      outcomes: [
        'lire un énoncé avant de le prouver (hypothèses, conclusion, arguments implicites) ;',
        'suivre l’état de la preuve à chaque ligne ;',
        'utiliser rfl, simp, rw, exact, apply, intro, constructor, cases, induction et omega ;',
        'écrire une preuve par récurrence et une preuve par cas ;',
        'structurer une preuve avec have, suffices et calc.',
      ],
      blocks: [
        {
          kind: 'p',
          text: 'Après `:= by`, on passe en mode tactique : au lieu d’écrire la preuve d’un bloc, on donne une suite d’instructions, les [[tactic|tactiques]], qui transforment le [[goal|but]] jusqu’à ce qu’il ne reste rien à prouver. À chaque ligne, Lean tient à jour l’état de la preuve : les [[hypothesis|hypothèses]] disponibles, au-dessus, et le but, après le symbole `⊢`.',
        },
        {
          kind: 'example',
          id: 'readStatement',
          title: 'Lire un énoncé avant de le prouver',
          intro:
            'Avant de prouver, lisez l’énoncé. `#check @nom` montre un théorème avec tous ses arguments.',
          after:
            'Dans `∀ {m n : Nat}, m < n.succ → m ≤ n` : les accolades indiquent des arguments implicites (Lean trouve m et n tout seul) ; ce qui est avant la dernière flèche est une hypothèse (m < n + 1, `n.succ` est le successeur n + 1) ; ce qui est après est la conclusion (m ≤ n). Lire ainsi un énoncé dit comment l’utiliser : `Nat.le_of_lt_succ h` transforme une preuve h de m < n + 1 en une preuve de m ≤ n. `Type u_1` signifie « un type de n’importe quel univers ».',
        },
        {
          kind: 'example',
          id: 'tacticRfl',
          title: 'rfl : égal par définition',
          intro:
            '[[rfl|rfl]] prouve `a = b` quand les deux côtés se calculent en la même chose. `n + 0 = n` marche, car l’addition est définie par récurrence sur son second argument.',
        },
        {
          kind: 'example',
          id: 'tacticSimp',
          title: 'simp : simplifier',
          intro:
            '[[simp|simp]] réécrit le but avec des centaines de lemmes de simplification (`x + 0 = x`, `l ++ [] = l`…). Il ferme le but s’il devient évident.',
          steps: [
            'Le but contient `a + 0` : simp sait que `a + 0 = a`.',
            'Après simp, il reste `a = b` : c’est exactement l’hypothèse h.',
          ],
        },
        {
          kind: 'example',
          id: 'tacticRw',
          title: 'rw : réécrire avec une égalité',
          intro:
            '[[rw|rw]] `[h]` remplace, dans le but, le côté gauche de l’égalité h par son côté droit. `rw [← h]` réécrit dans l’autre sens. Après la réécriture, rw essaie `rfl` tout seul.',
          steps: [
            'On veut a = c. L’hypothèse h₁ dit a = b : on remplace a par b.',
            'Le but devient b = c ; h₂ le réécrit en c = c, que rw ferme par rfl.',
          ],
        },
        {
          kind: 'example',
          id: 'tacticIntroExactApply',
          title: 'intro, apply, exact',
          intro:
            '[[intro|intro]] fait entrer l’hypothèse d’une implication dans le contexte ; [[apply|apply]] `h` remplace le but par ce qu’il faut pour utiliser h ; [[exact|exact]] `h` ferme le but quand h est exactement ce qui est demandé.',
          steps: [
            'Le but est une implication P → R : « supposons P ».',
            'hp : P est dans le contexte. Pour obtenir R, hqr dit qu’il suffit d’avoir Q.',
            'Pour obtenir Q, hpq dit qu’il suffit d’avoir P.',
            'Le but est P, et hp est exactement une preuve de P.',
          ],
        },
        {
          kind: 'example',
          id: 'tacticConstructor',
          title: 'constructor : découper un but',
          intro:
            '[[constructor|constructor]] découpe un `∧` (ou un `↔`) en deux buts. Le point `·` (tapé \\.) concentre la suite sur un but à la fois.',
          steps: ['Le but P ∧ Q devient deux buts : P, puis Q, chacun prouvé dans sa puce.'],
        },
        {
          kind: 'example',
          id: 'tacticOmega',
          title: 'omega : l’arithmétique linéaire',
          intro:
            '[[omega|omega]] prouve automatiquement les énoncés d’arithmétique linéaire sur `Nat` et `Int` (additions, soustractions, comparaisons, multiplication par une constante). Il connaît la soustraction tronquée de Nat.',
        },
        {
          kind: 'example',
          id: 'proofInduction',
          title: 'Preuve par récurrence sur Nat',
          intro:
            'Pour prouver une propriété de tout entier naturel, [[induction|induction]] la prouve pour 0 (cas `zero`), puis pour k + 1 en supposant qu’elle est vraie pour k (cas `succ`, avec l’hypothèse de récurrence `ih`).',
          steps: [
            'Le but porte sur un n quelconque : on raisonne par récurrence sur n.',
            'Cas zero : 0 + 0 = 0 se calcule, rfl suffit.',
            'Cas succ : on sait ih : 0 + k = k et on veut 0 + (k + 1) = k + 1. Nat.add_succ dit que a + (b + 1) = (a + b) + 1.',
            'Le but est devenu (0 + k).succ = k + 1 : rw [ih] remplace 0 + k par k, puis rfl ferme k.succ = k + 1.',
          ],
          after:
            'C’est la récurrence du lycée, écrite pour une machine : chaque cas est un but séparé, nommé (`case zero`, `case succ`).',
        },
        {
          kind: 'example',
          id: 'proofCases',
          title: 'Preuve par cas',
          intro:
            '[[cases|cases]] examine toutes les formes possibles d’une valeur : `true` ou `false` pour un Bool, le côté gauche ou droit pour un `∨`.',
          steps: [
            'b est un Bool : deux cas, false et true, chacun fermé par rfl.',
            'h : P ∨ Q. On ne sait pas lequel des deux est vrai : on traite les deux cas.',
            'Cas inl : on a hp : P. Q ∨ P est vrai par son côté droit.',
            'Cas inr : on a hq : Q. Q ∨ P est vrai par son côté gauche.',
          ],
        },
        {
          kind: 'example',
          id: 'proofHave',
          title: 'have : une étape intermédiaire',
          intro:
            '[[have|have]] prouve un résultat intermédiaire et l’ajoute au contexte, comme « on remarque d’abord que… » dans une preuve écrite.',
          steps: [
            'hb : b + 2 > 1 est maintenant disponible. On réécrit a avec h.',
            'Le but est exactement hb.',
          ],
        },
        {
          kind: 'example',
          id: 'proofSuffices',
          title: 'suffices : « il suffit de montrer que… »',
          intro:
            '`suffices h : énoncé by …` dit : si l’on avait h, on conclurait ainsi ; il reste alors à prouver h.',
          steps: ['Il reste à prouver n > 0, ce qui découle de h : n > 5.'],
        },
        {
          kind: 'example',
          id: 'proofCalc',
          title: 'calc : une chaîne d’égalités',
          intro:
            '[[calc|calc]] écrit une preuve comme au tableau : une suite d’égalités (ou d’inégalités), chacune justifiée. `_` désigne le côté droit de la ligne précédente.',
        },
        {
          kind: 'note',
          tone: 'tip',
          title: 'Méthode pour une nouvelle preuve',
          text: '1. Lisez l’énoncé : hypothèses, conclusion. 2. Écrivez `by` puis `sorry` et regardez le but. 3. Choisissez selon sa forme : un → (intro), un ∧ (constructor), un ∨ ou un ∃ dans une hypothèse (cases, obtain), un entier quelconque (induction), une égalité qui se calcule (rfl, simp), de l’arithmétique (omega). 4. Avancez d’une tactique à la fois en relisant le but après chacune.',
        },
      ],
    },
    {
      id: 'mathlib',
      title: 'Mathlib, la bibliothèque mathématique',
      minutes: 60,
      outcomes: [
        'trouver le lemme qu’il vous faut (exact?, apply?, recherche par nom, par forme ou en langage naturel) ;',
        'utiliser quelques théorèmes classiques et les tactiques norm_num, ring, linarith, positivity ;',
        'savoir comment contribuer à Mathlib.',
      ],
      blocks: [
        {
          kind: 'p',
          text: '[[mathlib|Mathlib]] est la bibliothèque mathématique de la communauté Lean : algèbre, analyse, topologie, théorie des nombres, probabilités… Dans la version vérifiée ici, l’index de Lean Visual Lab y compte environ 245 000 déclarations, dont près de 190 000 théorèmes et lemmes. Elle commence par `import Mathlib` et apporte les nombres réels `ℝ`, les rationnels `ℚ`, les complexes `ℂ`.',
        },
        {
          kind: 'example',
          id: 'mathlibExact',
          title: 'Trouver un lemme avec exact?',
          intro:
            '[[exact-search|exact?]] cherche dans tout ce qui est importé un lemme qui ferme le but, et propose la ligne à écrire. `apply?` propose des lemmes qui font avancer le but, et `rw?` des réécritures.',
          after:
            'Lean répond « Try this: exact Nat.add_comm a b » (dans l’éditeur, un clic remplace `exact?` par cette ligne ; « [apply] » est la trace de ce bouton dans le texte brut). Remplacez ensuite `exact?` par la proposition : la recherche est lente, elle ne doit pas rester dans le fichier.',
        },
        {
          kind: 'list',
          items: [
            'La Bibliothèque de Lean Visual Lab : « Chercher dans tout Mathlib » trouve un nom ou des mots dans les énoncés, hors ligne ; « Recherche par forme d’énoncé » demande à Lean (#find) les théorèmes dont la conclusion a une forme donnée, comme `_ + _ = _ + _`.',
            'La documentation de Mathlib en ligne : leanprover-community.github.io/mathlib4_docs, avec une recherche par nom.',
            'Loogle (loogle.lean-lang.org) : une recherche par forme d’énoncé et par constantes, en ligne.',
            'Les recherches en langage naturel fondées sur des modèles de langage, comme LeanSearch (leansearch.net) : on décrit le résultat en anglais (« the sum of two even numbers is even »). Leurs réponses sont des pistes : seul Lean confirme qu’un nom existe et qu’il convient.',
            'Deviner le nom : Mathlib suit des conventions. `mul_comm` (a * b = b * a), `add_le_add` (a ≤ b → c ≤ d → a + c ≤ b + d), `Nat.succ_le_of_lt`… Le nom décrit l’énoncé, de la conclusion vers les hypothèses.',
          ],
        },
        {
          kind: 'example',
          id: 'mathlibClassics',
          title: 'Quelques théorèmes classiques',
          intro:
            'Commutativité, inégalité triangulaire, positivité d’un carré, infinité des nombres premiers : chacun est déjà un théorème de Mathlib, qu’on applique à ses arguments.',
          after:
            'L’énoncé de `abs_add_le` est très général : il vaut dans tout groupe abélien ordonné en treillis (`[Lattice α] [AddCommGroup α]`…), donc pour ℤ, ℚ, ℝ à la fois. Les arguments entre crochets sont des instances de classes, trouvées automatiquement.',
        },
        {
          kind: 'example',
          id: 'mathlibTactics',
          title: 'Les tactiques de Mathlib',
          intro:
            '[[mathlib-tactics|norm_num]] calcule sur les nombres ; `ring` prouve les identités d’anneau commutatif ; `linarith` combine des inégalités linéaires ; `positivity` prouve qu’une expression est positive ; `omega` reste disponible pour les entiers.',
        },
        {
          kind: 'note',
          tone: 'info',
          title: 'Contribuer à Mathlib (pour aller plus loin)',
          text: 'Mathlib accepte les contributions par « pull requests » sur GitHub (leanprover-community/mathlib4). Avant d’écrire : présentez votre idée sur le Zulip de la communauté (leanprover.zulipchat.com), lisez le guide de contribution et les conventions de nommage et de style sur leanprover-community.github.io. Chaque ajout est relu par des mainteneurs, doit compiler avec tout Mathlib et respecter les linters. Commencez petit : un lemme manquant, une docstring.',
        },
      ],
    },
    {
      id: 'exercises',
      title: 'Exercices progressifs avec corrigés',
      minutes: 180,
      outcomes: [
        'prouver seul des énoncés de difficulté croissante ;',
        'écrire une preuve par récurrence sur les entiers et sur les listes ;',
        'choisir la tactique adaptée à la forme du but.',
      ],
      blocks: [
        {
          kind: 'p',
          text: 'Chaque exercice est un énoncé Lean qui se termine par `sorry` (« preuve à venir », que Lean accepte en le signalant). Remplacez `sorry` par une preuve. Cherchez vraiment avant d’ouvrir l’indice, puis le corrigé : il détaille le raisonnement et l’état de la preuve à chaque étape. Cochez « Je l’ai réussi » pour suivre votre progression (mémorisée sur cet ordinateur).',
        },
        {
          kind: 'exercise',
          id: 'ex1',
          solution: 'ex1Sol',
          level: 1,
          title: 'n + 0 = n',
          statement: 'Prouvez que zéro ajouté à droite ne change rien.',
          hint: 'L’addition de Nat est définie par récurrence sur son second argument : n + 0 se calcule.',
          steps: ['Le but n + 0 = n se réduit à n = n par calcul.'],
          reasoning: [
            'Dans Lean, `n + 0` est défini comme valant `n` : c’est la première règle de l’addition. Les deux côtés sont donc égaux par définition, et `rfl` suffit.',
            'Ce n’est pas le cas de `0 + n` : c’est l’exercice suivant.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex2',
          solution: 'ex2Sol',
          level: 1,
          title: '0 + n = n',
          statement: 'Prouvez que zéro ajouté à gauche ne change rien.',
          hint: 'Ici `rfl` échoue : n est inconnu, et l’addition calcule sur son second argument. Raisonnez par récurrence sur n.',
          steps: [
            'Récurrence sur n.',
            'Cas zero : 0 + 0 = 0 se calcule.',
            'Cas succ : avec ih : 0 + k = k, on veut 0 + (k + 1) = k + 1. Nat.add_succ ramène le but à (0 + k) + 1 = k + 1, et ih le termine.',
          ],
          reasoning: [
            'Le second argument de l’addition est n, une variable : Lean ne peut pas calculer `0 + n`. Il faut une récurrence.',
            'Pour 0 : `0 + 0` se calcule en `0`. Pour k + 1 : `0 + (k + 1)` vaut `(0 + k) + 1` par définition (lemme `Nat.add_succ`), puis l’hypothèse de récurrence remplace `0 + k` par `k`.',
            'Plusieurs réécritures peuvent s’écrire en une seule ligne : `rw [Nat.add_succ, ih]`.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex3',
          solution: 'ex3Sol',
          level: 1,
          title: 'Le double, fil rouge',
          statement: 'Prouvez que `double n` vaut `n + n`.',
          hint: '`unfold double` remplace double par sa définition ; il reste de l’arithmétique linéaire.',
          steps: [
            'Le but parle de double, une fonction à nous : omega ne la connaît pas.',
            'Après unfold, il reste 2 * n = n + n : de l’arithmétique linéaire pour omega.',
          ],
          reasoning: [
            'Les tactiques automatiques ne voient pas à travers vos définitions. `unfold double` (ou `simp [double]`) les ouvre.',
            '`2 * n = n + n` est linéaire (multiplication par une constante) : `omega` le prouve.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex4',
          solution: 'ex4Sol',
          level: 1,
          title: 'Échanger un « et »',
          statement: 'Prouvez que P ∧ Q implique Q ∧ P, en mode tactique.',
          hint: 'intro pour l’implication ; `obtain ⟨hp, hq⟩ := h` sépare une hypothèse « et » en ses deux preuves.',
          steps: [
            'Une implication : on suppose P ∧ Q.',
            'h : P ∧ Q contient deux preuves ; obtain les sépare.',
            'On a hp : P et hq : Q ; ⟨hq, hp⟩ est une preuve de Q ∧ P.',
          ],
          reasoning: [
            'Une preuve de `P ∧ Q` est un couple : la défaire donne ses deux composantes. Une preuve de `Q ∧ P` est le couple dans l’autre ordre.',
            'Variante en une ligne, en mode terme : `fun ⟨hp, hq⟩ => ⟨hq, hp⟩`.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex5',
          solution: 'ex5Sol',
          level: 1,
          title: 'Un carré égal à 49',
          statement: 'Prouvez qu’il existe un entier naturel dont le carré vaut 49.',
          hint: 'Pour un ∃, donnez le témoin et la preuve qu’il convient.',
          reasoning: [
            'Le témoin est 7. Il reste à prouver `7 * 7 = 49`, qui se calcule : `rfl`.',
            'Autre écriture : `refine ⟨7, ?_⟩` puis `rfl`, ou `exists 7`.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex6',
          solution: 'ex6Sol',
          level: 2,
          title: 'La somme d’une concaténation',
          statement:
            'Avec la fonction `somme` du fil rouge, prouvez que la somme de deux listes mises bout à bout est la somme des sommes.',
          hint: 'Récurrence sur la première liste (cas `nil` et `cons x xs`). `simp [somme]` déplie la définition ; terminez l’arithmétique avec omega.',
          steps: [
            'Récurrence sur l₁ : une liste est soit vide, soit x :: xs.',
            'Cas nil : [] ++ l₂ = l₂ et somme [] = 0 : simp termine.',
            'Cas cons : simp déplie somme et utilise ih.',
            'Il reste x + (somme xs + somme l₂) = x + somme xs + somme l₂ : l’associativité, pour omega.',
          ],
          reasoning: [
            'On raisonne sur la structure de l₁, comme une récurrence sur les entiers : la liste vide joue le rôle de 0, et `x :: xs` celui de k + 1.',
            'Pour `x :: xs`, `(x :: xs) ++ l₂` vaut `x :: (xs ++ l₂)`, dont la somme est `x + somme (xs ++ l₂)`, soit `x + (somme xs + somme l₂)` par hypothèse de récurrence.',
            'Il ne reste qu’à regrouper les termes : `omega`.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex7',
          solution: 'ex7Sol',
          level: 2,
          title: 'map ne change pas la longueur',
          statement:
            'Prouvez qu’appliquer une fonction à chaque élément d’une liste garde sa longueur.',
          hint: 'Récurrence sur l. `simp only [List.map, List.length]` déplie exactement ces deux définitions.',
          steps: [
            'Cas nil : les deux côtés se calculent en 0.',
            'Cas cons : on déplie map et length.',
            'Il reste (List.map f xs).length + 1 = xs.length + 1 : rw [ih].',
          ],
          reasoning: [
            '`simp only [...]` n’utilise que les lemmes donnés : on voit précisément ce qui change, à la différence de `simp` qui en essaie des centaines.',
            'Mathlib et la bibliothèque standard ont déjà ce résultat : `List.length_map`. `simp` seul le trouverait ; le refaire apprend la méthode.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex8',
          solution: 'ex8Sol',
          level: 2,
          title: 'Une chaîne d’inégalités',
          statement:
            'Prouvez a + 1 ≤ c à partir de a ≤ b et b < c, avec un calc (omega le ferait en un mot, mais l’exercice est d’écrire la chaîne).',
          hint: 'Sur Nat, b < c signifie b + 1 ≤ c. `Nat.add_le_add_right h₁ 1` prouve a + 1 ≤ b + 1.',
          reasoning: [
            'Première étape : ajouter 1 des deux côtés de a ≤ b donne a + 1 ≤ b + 1.',
            'Deuxième étape : b + 1 ≤ c est la définition même de b < c dans Nat, donc h₂ convient tel quel.',
            '`calc` enchaîne ≤ et ≤ (ou ≤ et <) tout seul, grâce à la transitivité.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex9',
          solution: 'ex9Sol',
          level: 3,
          title: 'Retourner une liste garde sa longueur',
          statement:
            'Avec la fonction `retourner` du fil rouge, prouvez que la liste retournée a la même longueur.',
          hint: 'Récurrence sur l. Dans le cas cons, prouvez d’abord avec `have` que la longueur de `retourner (x :: xs)` est celle de `retourner xs` plus 1.',
          steps: [
            'Cas cons, avec ih sur xs. La longueur de retourner (x :: xs) n’est pas encore exprimée avec celle de retourner xs.',
            'h relie les deux. On réécrit le but avec h, puis ih.',
            'Il reste xs.length + 1 = (x :: xs).length : vrai par définition de length.',
          ],
          reasoning: [
            '`retourner (x :: xs)` vaut `retourner xs ++ [x]` ; sa longueur est donc `(retourner xs).length + 1` (simp le voit avec la définition et `List.length_append`).',
            'Écrire ce fait avec `have` découpe la difficulté : une fois h obtenu, ih et une réécriture suffisent.',
            'C’est la méthode générale des preuves plus longues : isoler les petits faits, les prouver à part, puis les assembler.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex10',
          solution: 'ex10Sol',
          level: 3,
          title: 'Avec Mathlib : x ≤ x² quand x ≥ 1',
          statement: 'Sur les nombres réels (Mathlib), prouvez que x ≤ x² lorsque 1 ≤ x.',
          hint: '`nlinarith` est linarith avec des produits d’hypothèses. Donnez-lui h.',
          reasoning: [
            'x² − x = x (x − 1), produit de deux nombres positifs quand x ≥ 1. nlinarith multiplie les hypothèses entre elles (ici (x − 1) ≥ 0 par lui-même et par x) et cherche une combinaison linéaire.',
            'Preuve à la main possible : `have h0 : 0 ≤ x := by linarith`, puis `calc x = x * 1 := by ring`, `_ ≤ x * x := by gcongr` et `_ = x ^ 2 := by ring`.',
          ],
        },
      ],
    },
    {
      id: 'further',
      title: 'Aller plus loin',
      minutes: 60,
      outcomes: [
        'écrire des fonctions récursives, avec match et une preuve de terminaison ;',
        'utiliser la notation do, IO et la monade Option ;',
        'créer une tactique et une notation simples ;',
        'savoir où apprendre la suite.',
      ],
      blocks: [
        {
          kind: 'example',
          id: 'recursionMatch',
          title: 'Récursion et filtrage (match)',
          intro:
            'Une fonction se définit par cas sur la forme de son argument ([[match|match]]). Lean doit savoir qu’elle [[termination|termine]] : c’est automatique quand chaque appel porte sur un morceau de l’argument ; sinon, `termination_by` et `decreasing_by` disent pourquoi.',
        },
        {
          kind: 'example',
          id: 'doNotation',
          title: 'La notation do et les effets (IO)',
          intro:
            'La notation `do` écrit une suite d’étapes : `let mut` (une variable modifiable, localement), `for`, `return`. `IO` est le type des programmes qui agissent sur le monde (afficher, lire un fichier). `#eval main` exécute le programme.',
          after:
            '`Id.run do` permet ce style impératif dans une fonction pure : Lean le traduit en récursion. Un vrai exécutable se compile avec `lake build` et une fonction `main`.',
        },
        {
          kind: 'example',
          id: 'optionMonad',
          title: 'Les monades : l’exemple d’Option',
          intro:
            'Une [[monad|monade]] décrit comment enchaîner des calculs qui ont un effet. Avec Option, l’effet est « peut échouer » : `let x ← diviser a b` continue avec x si le résultat est `some x`, et arrête tout au premier `none`.',
        },
        {
          kind: 'example',
          id: 'macros',
          title: 'Métaprogrammation : tactiques et notations',
          intro:
            'Lean est écrit en Lean, et on peut l’étendre depuis un fichier. Une [[macro|macro]] définit une nouvelle syntaxe à partir de syntaxe existante ; ici, une tactique qui essaie plusieurs tactiques à la suite.',
          after:
            'Pour aller plus loin : `syntax` et `macro_rules` pour une syntaxe plus riche, `elab` pour une tactique qui inspecte le but (le livre « Metaprogramming in Lean 4 »).',
        },
        {
          kind: 'example',
          id: 'aesopDecide',
          title: 'Automatisation avancée',
          intro:
            '[[aesop|aesop]] cherche une preuve en combinant des règles (logique, simp, constructeurs) ; `decide` calcule la vérité d’un énoncé décidable ; `norm_num` prouve aussi qu’un nombre est premier.',
          after:
            '`polyrith` (Mathlib) trouve les coefficients d’une preuve par combinaison d’égalités polynomiales, mais il interroge un service de calcul en ligne (SageMath) : il n’est pas utilisé ici. Il écrit une ligne `linear_combination …`, qui elle se vérifie hors ligne.',
        },
        {
          kind: 'list',
          items: [
            'Le site officiel de Lean : lean-lang.org (installation, documentation, actualités).',
            'Theorem Proving in Lean 4 (TPIL4), le manuel de référence sur les preuves : lean-lang.org/theorem_proving_in_lean4.',
            'Mathematics in Lean, de Jeremy Avigad et Patrick Massot, pour faire des mathématiques avec Mathlib : leanprover-community.github.io/mathematics_in_lean.',
            'Functional Programming in Lean, de David Thrane Christiansen, pour Lean comme langage de programmation : lean-lang.org/functional_programming_in_lean.',
            'Le Natural Number Game, pour s’entraîner aux preuves sur Nat dans le navigateur : adam.math.hhu.de.',
            'La communauté : leanprover-community.github.io (le site de Mathlib) et le Zulip leanprover.zulipchat.com, où l’on pose ses questions (canal « new members »).',
            'Le code de Lean et ses versions : github.com/leanprover/lean4 (notes de version de chaque version).',
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          title: 'Les adresses ne sont pas des liens',
          text: 'Dans l’application de bureau, les adresses sont affichées en texte, pour ne pas quitter la fenêtre : copiez-les dans votre navigateur.',
        },
      ],
    },
    {
      id: 'pitfalls',
      title: 'Erreurs fréquentes et points d’attention',
      minutes: 45,
      outcomes: [
        'comprendre pourquoi Lean est exigeant au début ;',
        'reconnaître les messages d’erreur les plus courants et savoir quoi faire.',
      ],
      blocks: [
        {
          kind: 'p',
          text: 'Lean a la réputation d’être difficile au début, pour de bonnes raisons. Le [[kernel|noyau]] ne laisse passer aucun trou : un « c’est évident » doit être justifié. Les types sont stricts : `Nat` n’est pas `Int`, et `2` n’a pas le même sens dans ℕ et dans ℝ. Les univers et les arguments implicites apparaissent dans les messages. L’égalité « par définition » (que `rfl` voit) n’est pas l’égalité « prouvée » (qu’il faut réécrire). Et les messages, en anglais, décrivent ce que Lean a vu, pas ce que vous vouliez dire. Voici les plus courants, avec la réponse exacte de Lean.',
        },
        {
          kind: 'pitfall',
          id: 'errTypeMismatch',
          title: 'Type mismatch',
          why: 'La valeur n’a pas le type annoncé : ici une chaîne là où un Nat est attendu. Lean dit ce qu’il a trouvé (has type) et ce qu’il attendait (but is expected to have type).',
          fix: 'Comparez les deux types du message. Corrigez la valeur, ou le type annoncé, ou ajoutez une conversion (`(n : Int)`, `toString n`).',
        },
        {
          kind: 'pitfall',
          id: 'errUnknown',
          title: 'Unknown identifier',
          why: 'Le nom n’existe pas à cet endroit : faute de frappe, déclaration placée plus bas dans le fichier (Lean lit de haut en bas), namespace non ouvert, ou import manquant.',
          fix: 'Vérifiez l’orthographe et l’ordre des déclarations. Pour un nom d’un namespace : nom complet (`Fondamentaux.double`) ou `open Fondamentaux`.',
        },
        {
          kind: 'pitfall',
          id: 'errRfl',
          title: 'The rfl tactic failed',
          why: 'Les deux côtés ne sont pas égaux par simple calcul. `a + b` et `b + a` sont égaux, mais il faut une preuve (la commutativité), pas un calcul : a et b sont des variables.',
          fix: 'Utilisez un lemme (`rw [Nat.add_comm]`, `exact Nat.add_comm a b`) ou une tactique (`omega`, `simp`, `ring` avec Mathlib).',
        },
        {
          kind: 'pitfall',
          id: 'errUnsolved',
          title: 'unsolved goals',
          why: 'La preuve s’arrête alors qu’il reste des buts. Ici constructor en a créé deux, et seul le premier est prouvé : Lean montre celui qui reste (case right).',
          fix: 'Lisez le but restant affiché dans le message et ajoutez la tactique qui le ferme. Les puces `·` évitent d’oublier un but.',
        },
        {
          kind: 'pitfall',
          id: 'errNoRepr',
          title: 'could not synthesize a Repr or ToString instance',
          why: '`#eval` doit afficher le résultat, et Lean ne sait pas afficher une fonction (ni une structure sans `deriving Repr`). C’est une instance de classe manquante.',
          fix: 'Évaluez la fonction sur un argument (`#eval f 3`), ou ajoutez `deriving Repr` à votre structure.',
        },
        {
          kind: 'pitfall',
          id: 'errTermination',
          title: 'fail to show termination',
          why: 'Lean refuse une fonction récursive dont il ne voit pas qu’elle s’arrête : une fonction qui boucle permettrait de prouver n’importe quoi. Ici l’argument grandit (n + 1) au lieu de diminuer.',
          fix: 'Faites décroître l’argument, ou indiquez une mesure qui décroît avec `termination_by` (et sa preuve avec `decreasing_by`), comme `chiffres` au chapitre 8.',
        },
        {
          kind: 'pitfall',
          id: 'errNoImport',
          title: 'Unknown identifier, faute d’import',
          why: 'Les nombres réels et presque tous les théorèmes de mathématiques viennent de Mathlib. Sans `import Mathlib`, ils n’existent pas.',
          fix: 'Ajoutez `import Mathlib` en première ligne, dans un projet qui dépend de Mathlib (comme mathlib-demo).',
        },
        {
          kind: 'pitfall',
          id: 'errAutoImplicit',
          title: 'Le piège des variables automatiques',
          why: 'Sans Mathlib, `ℝ` n’existe pas, mais Lean ne le dit pas : dans un énoncé, un nom inconnu d’une seule lettre devient un argument implicite automatique ([[auto-implicit|autoImplicit]]). `ℝ` est donc un type quelconque, sans addition avec un Nat, d’où ce message déroutant.',
          fix: 'Ajoutez l’import manquant. Beaucoup de projets désactivent ce comportement : `set_option autoImplicit false` (c’est le réglage de Mathlib).',
        },
        {
          kind: 'pitfall',
          id: 'errLean3',
          title: 'Du code Lean 3',
          why: '`begin … end`, `refl` et `ℕ` sans Mathlib viennent de Lean 3 : Lean 4 ne les connaît pas. Les messages (begin inconnu, end sans portée) ne disent pas « c’est du Lean 3 ».',
          fix: 'Écrivez `by` suivi des tactiques indentées, `rfl` au lieu de `refl`, `Nat` au lieu de `nat`. Méfiez-vous des réponses en ligne anciennes (avant 2023).',
        },
        {
          kind: 'pitfall',
          id: 'errSorry',
          title: 'declaration uses sorry',
          why: '`sorry` admet n’importe quel but sans preuve. Lean accepte le fichier mais le signale : la déclaration n’est pas prouvée, et tout ce qui l’utilise non plus.',
          fix: 'C’est normal pendant l’écriture d’une preuve. Une preuve terminée ne doit plus contenir de `sorry` ; `#print axioms nom` liste ce dont dépend un théorème (`sorryAx` trahit un trou).',
        },
        {
          kind: 'pitfall',
          id: 'errNatSub',
          title: 'La soustraction de Nat',
          why: 'Pas d’erreur ici, et c’est le piège : dans Nat, 3 − 5 vaut 0. Ce fichier est accepté, et le même calcul dans Int donne 3.',
          fix: 'Travaillez dans Int (ou ℝ) dès qu’une soustraction peut devenir négative. omega connaît cette règle ; vos énoncés doivent la prendre en compte (souvent avec une hypothèse b ≤ a).',
        },
        {
          kind: 'note',
          tone: 'tip',
          title: 'Quand on est bloqué',
          text: 'Relisez le but (il change à chaque ligne). Remplacez la fin de la preuve par `sorry` pour isoler l’étape qui bloque. Essayez `exact?`. Cherchez le lemme dans la Bibliothèque. Ajoutez un `have` pour l’étape intermédiaire. Et posez la question sur le Zulip de Lean, avec un exemple minimal qui compile (un « MWE ») : la communauté est accueillante.',
        },
      ],
    },
  ],
};

const en: LearnDictionary = {
  title: 'Lean Fundamentals',
  subtitle:
    'A progressive written tutorial, with worked examples and corrected exercises, to learn Lean 4 as a formal proof assistant: from the first line of code to the first proof by induction, then Mathlib.',
  kindLabel: 'Progressive written tutorial · worked examples · corrected exercises',
  facts: [
    {
      label: 'Audience',
      value:
        'Mathematicians, computer scientists, engineers, students: anyone who wants to write statements and proofs checked by a machine.',
    },
    {
      label: 'Prerequisites',
      value:
        'None in Lean. Useful: basic logic (and, or, implies, for all, there exists) and some practice of a programming language. Everything else is explained.',
    },
    { label: 'Time', value: 'About 10 hours: 4 h of reading, 6 h of practice and exercises.' },
    {
      label: 'Version',
      value: 'Lean 4 and Mathlib 4 (Lean 3 is obsolete since the community migrated).',
    },
    { label: 'License', value: 'MIT, like the rest of Lean Visual Lab.' },
  ],
  testedTitle: 'Every example was checked by Lean',
  testedBody:
    'The examples, Lean’s answers and the proof states shown here are not written by hand: they come from Lean itself, which compiled every example on {date} (Lean {lean}, Mathlib {mathlib}). The same files make up the Lean project lean/examples/fundamentals of the repository.',
  versionSame: 'Your Lean session uses the same version: you should get the same answers.',
  versionDifferent:
    'Your Lean session uses Lean {version}. The examples were checked with Lean {lean}: most will work the same, but a message or a name may differ (Lean evolves fast).',
  versionUnknown: 'Connect Lean (top right button) to compare its version with the examples’.',
  updateTitle: 'Updates',
  updateBody:
    'When Lean or Mathlib changes version, npm run tutorial:check compiles every example again and reports those whose answer changed; npm run tutorial:check -- --record then records Lean’s new answers, and npm run tutorial:export regenerates the Lean project.',
  contentsLabel: 'Contents',
  progressLabel: 'exercises solved',
  chapterLabel: 'Chapter',
  minutesLabel: 'min',
  outcomesLabel: 'By the end of this chapter, you will know how to:',
  copy: 'Copy',
  copied: 'Copied',
  leanAnswer: 'Lean’s answer',
  leanSilent: 'Lean prints nothing: the file is accepted, without error.',
  leanRejects: 'Lean rejects this code. Its message:',
  leanSorry: 'Lean accepts the file but reports the hole left by sorry:',
  stepByStep: 'Step by step: the proof state',
  stepLabel: 'Step',
  stepBefore: 'Before line',
  stepPrevious: 'Previous step',
  stepNext: 'Next step',
  stepDone: 'No goals left',
  stepDoneBody: 'After the last line, nothing is left to prove: Lean accepts the proof.',
  hintShow: 'Show a hint',
  hintHide: 'Hide the hint',
  solutionShow: 'Show the solution',
  solutionHide: 'Hide the solution',
  reasoningLabel: 'The reasoning',
  levelLabel: 'Level:',
  levels: { 1: 'easy', 2: 'medium', 3: 'hard' },
  markDone: 'I solved it',
  done: 'Solved',
  pitfallWhy: 'Why',
  pitfallFix: 'What to do',
  glossaryLinkTitle: 'See in the glossary',
  exampleOf: 'Example',
  chapters: [
    {
      id: 'intro',
      title: 'Introduction and prerequisites',
      minutes: 20,
      outcomes: [
        'say what Lean is and what it guarantees (and does not);',
        'know why this tutorial targets Lean 4 and Mathlib 4;',
        'know the common thread and the path of the tutorial.',
      ],
      blocks: [
        {
          kind: 'p',
          text: '[[lean4|Lean]] is both a functional programming language and a proof assistant. You write definitions, mathematical statements and their proofs in it; Lean checks every step. An accepted proof is accepted because its [[kernel|kernel]], a small checking program, verified it, not because its author is trusted.',
        },
        {
          kind: 'p',
          text: 'A Lean file (`.lean`) is UTF-8 text written in Lean’s grammar. It contains commands: `import` (what the file uses), `namespace` (a prefix for names), `def` (a definition), `theorem` (a statement and its proof), `#eval` (compute), `#check` (show a type).',
        },
        {
          kind: 'table',
          head: ['You are…', 'What Lean brings you'],
          rows: [
            [
              'a mathematician',
              'proofs checked down to the last detail, and Mathlib, a library of nearly 190,000 theorems and lemmas',
            ],
            [
              'a computer scientist',
              'a typed functional language in which you prove that programs do what they claim',
            ],
            [
              'an engineer',
              'formal specification and verification (algorithms, protocols, computations)',
            ],
            ['a student', 'a tireless checker that says exactly what is missing in an argument'],
          ],
        },
        {
          kind: 'p',
          text: 'Useful but not mandatory background: formal logic (connectives, quantifiers), functional programming (functions, recursion, no mutable variables), and an idea of type theory (every object has a type). Chapter 4 covers all this step by step. Mathematical induction helps for chapter 5.',
        },
        {
          kind: 'note',
          tone: 'info',
          title: 'Why Lean 4, not Lean 3',
          text: 'Lean 3 is no longer maintained: the community ported Mathlib to Lean 4 (the port was completed in 2023), and all current tools target Lean 4. Tutorials and online answers written for Lean 3 (with `begin … end`, `refl`, `nat`) no longer work: chapter 9 shows what Lean 4 says about such code. Lean 4 is also a real, compiled programming language, in which Lean itself is written.',
        },
        {
          kind: 'p',
          text: 'The common thread: chapter after chapter, you build a small `Fondamentaux` library of functions on numbers and lists (`double`, `carre`, `somme`, `retourner`, a `Point` type) and theorems about them. Each chapter adds a piece; chapter 7 has you prove its properties yourself.',
        },
        {
          kind: 'list',
          ordered: true,
          items: [
            'Introduction and prerequisites (this chapter)',
            'Installation and setup',
            'First steps: Hello World, #eval, def, theorem, example, basic types',
            'Language fundamentals: functions, structures, classes, Prop and Type, logic',
            'Proofs, the heart of Lean: tactics, proof state, induction, cases',
            'Mathlib: finding a lemma, classic theorems, contributing',
            'Progressive exercises with solutions',
            'Going further: programming, effects, metaprogramming, automation, resources',
            'Common errors and why Lean is demanding',
          ],
        },
        {
          kind: 'note',
          tone: 'tip',
          title: 'How to read this tutorial',
          text: 'Each example shows the code, then Lean’s exact answer. Proofs have a "Step by step" mode that shows the goal before each line. Type the examples yourself rather than copying them: syntax is learned by writing. Words with a dotted underline link to the glossary.',
        },
      ],
    },
    {
      id: 'install',
      title: 'Installation and setup',
      minutes: 30,
      outcomes: [
        'install Lean Visual Lab (.deb) and Lean 4 on Linux;',
        'know how much disk space and memory to plan for;',
        'try an example of the tutorial on your computer.',
      ],
      blocks: [
        {
          kind: 'p',
          text: 'Lean Visual Lab installs on Linux (Debian, Ubuntu and derivatives) with a `.deb` package. The application does not contain Lean: it drives the real Lean installed on the computer by [[elan|elan]], Lean’s version manager.',
        },
        {
          kind: 'table',
          head: ['Item', 'Measured disk space', 'Role'],
          rows: [
            [
              'Lean Visual Lab (.deb package)',
              'about 4 MB downloaded, 15 MB installed',
              'the interface and its local service',
            ],
            ['Node.js 22 or later', 'about 130 MB', 'runs the application’s local service'],
            [
              'One Lean version (toolchain)',
              '3.3 GB (Lean 4.37.0-rc2)',
              'compiler, language server, lake; each installed version adds as much',
            ],
            [
              'Mathlib (mathlib-demo project)',
              '8.1 GB (7.3 GB of it for Mathlib)',
              'the sources and compiled files of Mathlib and its dependencies',
            ],
          ],
        },
        {
          kind: 'table',
          head: ['Use', 'Memory', 'Free disk'],
          rows: [
            [
              'chapters 3 to 5 and 7 (without Mathlib)',
              '4 GB is enough (a simple file: about 300 MB for Lean)',
              '5 GB',
            ],
            [
              'chapter 6 and Mathlib examples',
              '8 GB minimum, 16 GB advised (an "import Mathlib" file: about 4.4 GB at peak)',
              '15 GB',
            ],
            [
              'statement-shape search (#find) in the Library',
              '16 GB advised (about 8 to 9 GB for the search process)',
              '15 GB',
            ],
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          title: 'Where these figures come from',
          text: 'Measured on 24 December 2026 on the development computer (Debian 13): size of the ~/.elan/toolchains and mathlib-demo/.lake folders, peak memory of Lean while compiling an example of this tutorial. They vary between versions.',
        },
        {
          kind: 'list',
          ordered: true,
          items: [
            'Install elan (and Lean with it), following the official installation page (lean-lang.org, Install section). Elan installs the `lean`, `lake` and `elan` commands in `~/.elan/bin`.',
            'Install Node.js 22 or later, from your package manager or nodejs.org.',
            'Install Lean Visual Lab: `sudo apt install ./Lean.Visual.Lab_<version>_amd64.deb`. The package depends on `libwebkit2gtk-4.1-0` and `libgtk-3-0`, which apt installs if needed.',
            'Start the application, then click "Connect Lean": it starts Lean on the demo project. Settings › System status shows the tools found and their versions.',
            'For Mathlib, open the Library and click the setup button: the application creates the mathlib-demo project and downloads Mathlib and its cache (several GB, once).',
          ],
        },
        {
          kind: 'p',
          text: 'To try an example: in the Library, "Open the examples" opens the `MathlibDemo/Catalogue.lean` file of the mathlib-demo project in the Workspace. Switch to Edit mode, paste the example at the end of the file (without repeating the `import Mathlib` line, which must stay first), then "Sync with Lean". Lean answers below the editor. Do not save if you want to keep the original file.',
        },
        {
          kind: 'note',
          tone: 'warn',
          title: 'In a file that imports Mathlib, Lean writes ℕ instead of Nat',
          text: 'Mathlib adds notations: Lean then shows `ℕ` for `Nat`, `ℤ` for `Int`. The answers shown here, for the chapters without Mathlib, were obtained without `import Mathlib`. The meaning is the same.',
        },
        {
          kind: 'p',
          text: 'To work outside the application, the `lean/examples/fundamentals` folder of the repository is a complete Lean project: a `lakefile.lean` file, a `lean-toolchain` file (the Lean version), and one file per example. In that folder, `lake exe cache get` then `lake build` compile everything (downloading Mathlib). An editor with the Lean 4 extension, such as VS Code, then shows the goals live.',
        },
      ],
    },
    {
      id: 'first-steps',
      title: 'First steps',
      minutes: 45,
      outcomes: [
        'read the structure of a Lean file, from its beginning to its end;',
        'compute with #eval and show a type with #check;',
        'tell def, theorem and example apart;',
        'use Nat, Int, Bool, String and List.',
      ],
      blocks: [
        {
          kind: 'p',
          text: 'Here is a complete Lean file. At the beginning: the `import` lines, if any (always first), then a module comment `/-! … -/`. In the middle: commands, one per declaration. At the end: nothing mandatory, except closing each open `namespace` or `section` with an `end` of the same name.',
        },
        {
          kind: 'example',
          id: 'anatomy',
          title: 'Anatomy of a file',
          after:
            'The `namespace` makes `double` really called `Fondamentaux.double`. The `/-- … -/` comment just before a declaration is its [[docstring|docstring]]. `--` starts a comment up to the end of the line. There is no semicolon: a new line ends the command, and indentation matters in proofs.',
        },
        {
          kind: 'example',
          id: 'hello',
          title: 'Hello World with #eval',
          intro:
            '[[eval|#eval]] asks Lean to compute an expression and print the result. It is Lean’s "Hello World": no main program needed.',
          after:
            'Strings are printed with quotes. `s!"…{x}…"` inserts a value into a string (interpolation).',
        },
        {
          kind: 'example',
          id: 'check',
          title: 'Asking for a type with #check',
          intro:
            '[[check|#check]] runs nothing: it shows the type of an expression. In Lean, everything has a type, including types themselves and theorems.',
          after:
            '`Nat → Nat` reads "function that takes a Nat and returns a Nat". The type of `Nat.add_comm` is a statement: "for all n and m, n + m = m + n". A theorem is a value whose type is the statement it proves.',
        },
        {
          kind: 'example',
          id: 'defTheoremExample',
          title: 'def, theorem and example',
          intro:
            'Three ways of declaring something. [[def|def]] defines a value or a function; [[theorem|theorem]] states a property and proves it, under a reusable name; [[example|example]] proves without giving a name (to practise or test).',
          after:
            'The syntax is always the same: `keyword name (arguments) : type := value`. For a theorem, the type is the statement and the value is the proof. Here `rfl` is enough because `carre 2` computes to `4`.',
        },
        {
          kind: 'example',
          id: 'baseTypes',
          title: 'Basic types: Nat, Int, Bool, String, List',
          intro:
            '`Nat` (also written ℕ): the natural numbers 0, 1, 2…; `Int` (ℤ): the integers; `Bool`: `true` or `false`; `String`: text; `List α`: a list of elements of type α.',
          after:
            'Beware of the two traps visible here: `Nat` division is integer division (7 / 2 is 3) and `Nat` subtraction stops at 0 (5 − 8 is 0, since `Nat` has no negatives). With `Int`, 5 − 8 is indeed −3. `(5 : Int)` forces the type of an expression.',
        },
        {
          kind: 'note',
          tone: 'tip',
          title: 'Common thread',
          text: 'The `Fondamentaux` library now contains `double` and `carre`, with their first theorems `double_zero` and `carre_deux`.',
        },
      ],
    },
    {
      id: 'language',
      title: 'Language fundamentals',
      minutes: 60,
      outcomes: [
        'write functions, with explicit and implicit arguments;',
        'use List, Option, Prod and Sigma;',
        'define a structure, a class and its instances;',
        'explain the difference between Prop and Type;',
        'write ∀, ∃, →, ↔, ¬, ∧, ∨ and their simplest proofs.',
      ],
      blocks: [
        {
          kind: 'example',
          id: 'functions',
          title: 'Types and functions',
          intro:
            'A function is defined with `def`, its arguments in parentheses with their type, then the type of the result. `fun x => …` writes a function without a name (a lambda).',
          after:
            'A function of two arguments is really a function that returns a function: `ajouter 10` has type `Nat → Nat`. This is partial application. You write `f x`, without parentheses around the argument.',
        },
        {
          kind: 'example',
          id: 'implicitArgs',
          title: 'Implicit arguments',
          intro:
            'An argument in braces `{α : Type}` is [[implicit|implicit]]: Lean guesses it from the other arguments. `@identite` shows the function with all its arguments.',
        },
        {
          kind: 'example',
          id: 'dataStructures',
          title: 'Data structures: List, Option, Prod, Sigma',
          intro:
            '[[list|List]], [[option|Option]] and [[prod|Prod]] are the basic data structures. `Option` replaces the "null" value of other languages: a function that may fail returns `none` or `some v`.',
          after:
            'The Sigma `(n : Nat) × Fin (n + 1)` is a pair whose second element is a number smaller than n + 1: its type depends on the first value. It is a first example of a dependent type, Lean’s great strength.',
        },
        {
          kind: 'example',
          id: 'structures',
          title: 'Structures',
          intro:
            'A [[structure|structure]] groups named fields. `deriving Repr` asks Lean to know how to print it (otherwise `#eval` refuses, see chapter 9).',
          after:
            '`⟨3, -4⟩` (angle brackets, typed \\< and \\>) builds a structure without naming the fields. A function named `Point.add` can also be called `p.add p`: this is dot notation.',
        },
        {
          kind: 'example',
          id: 'classes',
          title: 'Classes and instances',
          intro:
            'A [[class|class]] describes an operation that several types can provide; an instance provides it for a given type. This is how `+` works for `Nat`, `Int`, `ℝ`… and for your `Point`.',
          after:
            'Lean picks the instance by itself, from the type: this is instance resolution. When it finds none, it says so ("failed to synthesize"), see chapter 9.',
        },
        {
          kind: 'example',
          id: 'propVsType',
          title: 'Prop and Type',
          intro:
            'This is Lean’s central idea: statements are types, and their proofs are values of those types. [[propNat|Prop]] is the type of statements; [[type|Type]] is the type of data.',
          after:
            '`2 + 2 = 4` is a statement (of type `Prop`); `deux_deux` is a proof of it (of type `2 + 2 = 4`). `Prop` and `Type` have a type too: `Type` lives in `Type 1`, and so on. These are the [[universe|universes]], which avoid paradoxes. A `Bool` is a computation result; a `Prop` is a statement you prove, even when it cannot be computed. `decide` bridges the two when the statement is computable.',
        },
        {
          kind: 'table',
          head: ['', 'Prop', 'Type'],
          rows: [
            ['What it is', 'a statement', 'a data type'],
            ['Examples', '`2 + 2 = 4`, `∀ n, n + 0 = n`', '`Nat`, `String`, `List Nat`'],
            ['Its values', 'proofs', 'data: 3, "abc", [1, 2]'],
            [
              'Do we compare two values?',
              'no: two proofs of the same statement are considered equal',
              'yes',
            ],
            ['Declared with', '`theorem`, `example`', '`def`'],
          ],
        },
        {
          kind: 'example',
          id: 'quantifiers',
          title: 'Quantifiers: ∀ and ∃',
          intro:
            '[[forall|∀]] ("for all", typed \\forall) and [[exists|∃]] ("there exists", \\exists). Proving a ∀ means giving a function that builds a proof for each value; proving an ∃ means giving a witness and the proof that it works.',
        },
        {
          kind: 'example',
          id: 'logic',
          title: 'Implication, equivalence, negation',
          intro:
            'Logical connectives are types like any other. [[implication|→]] is the type of functions; ∧ (\\and) is a pair of proofs; ∨ (\\or) is one of the two; [[iff|↔]] (\\iff) is a pair of implications; [[not|¬]] (\\not) P means "P → False".',
          after:
            '`variable (P Q : Prop)` declares variables valid for the rest of the file (or of the `section`). This way of writing proofs directly as values is called [[term-mode|term mode]]. The next chapter introduces tactic mode, more comfortable for long proofs.',
        },
        {
          kind: 'note',
          tone: 'tip',
          title: 'Typing the symbols',
          text: 'In Lean’s editor, a backslash followed by a name gives a symbol: \\forall → ∀, \\exists → ∃, \\to → →, \\iff → ↔, \\not → ¬, \\and → ∧, \\or → ∨, \\N → ℕ, \\R → ℝ, \\< → ⟨, \\> → ⟩, \\l → ←, \\. → ·, \\1 → ₁.',
        },
        {
          kind: 'note',
          tone: 'tip',
          title: 'Common thread',
          text: 'The library gains the `Point` type (with its addition, through an `Add` instance) and the `diviser` function, which returns an `Option`.',
        },
      ],
    },
    {
      id: 'proofs',
      title: 'Proofs, the heart of Lean',
      minutes: 90,
      outcomes: [
        'read a statement before proving it (hypotheses, conclusion, implicit arguments);',
        'follow the proof state at each line;',
        'use rfl, simp, rw, exact, apply, intro, constructor, cases, induction and omega;',
        'write a proof by induction and a proof by cases;',
        'structure a proof with have, suffices and calc.',
      ],
      blocks: [
        {
          kind: 'p',
          text: 'After `:= by`, you enter tactic mode: instead of writing the proof in one piece, you give a sequence of instructions, the [[tactic|tactics]], which transform the [[goal|goal]] until nothing is left to prove. At each line Lean keeps the proof state up to date: the available [[hypothesis|hypotheses]], above, and the goal, after the `⊢` symbol.',
        },
        {
          kind: 'example',
          id: 'readStatement',
          title: 'Reading a statement before proving it',
          intro:
            'Before proving, read the statement. `#check @name` shows a theorem with all its arguments.',
          after:
            'In `∀ {m n : Nat}, m < n.succ → m ≤ n`: braces mark implicit arguments (Lean finds m and n by itself); what comes before the last arrow is a hypothesis (m < n + 1, `n.succ` is the successor n + 1); what comes after is the conclusion (m ≤ n). Reading a statement this way tells how to use it: `Nat.le_of_lt_succ h` turns a proof h of m < n + 1 into a proof of m ≤ n. `Type u_1` means "a type of any universe".',
        },
        {
          kind: 'example',
          id: 'tacticRfl',
          title: 'rfl: equal by definition',
          intro:
            '[[rfl|rfl]] proves `a = b` when both sides compute to the same thing. `n + 0 = n` works, because addition is defined by recursion on its second argument.',
        },
        {
          kind: 'example',
          id: 'tacticSimp',
          title: 'simp: simplify',
          intro:
            '[[simp|simp]] rewrites the goal with hundreds of simplification lemmas (`x + 0 = x`, `l ++ [] = l`…). It closes the goal if it becomes obvious.',
          steps: [
            'The goal contains `a + 0`: simp knows that `a + 0 = a`.',
            'After simp, `a = b` is left: exactly the hypothesis h.',
          ],
        },
        {
          kind: 'example',
          id: 'tacticRw',
          title: 'rw: rewrite with an equality',
          intro:
            '[[rw|rw]] `[h]` replaces, in the goal, the left side of the equality h with its right side. `rw [← h]` rewrites the other way. After rewriting, rw tries `rfl` by itself.',
          steps: [
            'We want a = c. Hypothesis h₁ says a = b: we replace a with b.',
            'The goal becomes b = c; h₂ rewrites it to c = c, which rw closes with rfl.',
          ],
        },
        {
          kind: 'example',
          id: 'tacticIntroExactApply',
          title: 'intro, apply, exact',
          intro:
            '[[intro|intro]] moves the hypothesis of an implication into the context; [[apply|apply]] `h` replaces the goal with what is needed to use h; [[exact|exact]] `h` closes the goal when h is exactly what is asked.',
          steps: [
            'The goal is an implication P → R: "assume P".',
            'hp : P is in the context. To get R, hqr says Q is enough.',
            'To get Q, hpq says P is enough.',
            'The goal is P, and hp is exactly a proof of P.',
          ],
        },
        {
          kind: 'example',
          id: 'tacticConstructor',
          title: 'constructor: splitting a goal',
          intro:
            '[[constructor|constructor]] splits an `∧` (or an `↔`) into two goals. The bullet `·` (typed \\.) focuses on one goal at a time.',
          steps: ['The goal P ∧ Q becomes two goals: P, then Q, each proved in its bullet.'],
        },
        {
          kind: 'example',
          id: 'tacticOmega',
          title: 'omega: linear arithmetic',
          intro:
            '[[omega|omega]] automatically proves linear arithmetic statements on `Nat` and `Int` (additions, subtractions, comparisons, multiplication by a constant). It knows Nat’s truncated subtraction.',
        },
        {
          kind: 'example',
          id: 'proofInduction',
          title: 'Proof by induction on Nat',
          intro:
            'To prove a property of every natural number, [[induction|induction]] proves it for 0 (case `zero`), then for k + 1 assuming it holds for k (case `succ`, with the induction hypothesis `ih`).',
          steps: [
            'The goal is about an arbitrary n: we reason by induction on n.',
            'Case zero: 0 + 0 = 0 computes, rfl is enough.',
            'Case succ: we know ih : 0 + k = k and want 0 + (k + 1) = k + 1. Nat.add_succ says a + (b + 1) = (a + b) + 1.',
            'The goal is now (0 + k).succ = k + 1: rw [ih] replaces 0 + k with k, then rfl closes k.succ = k + 1.',
          ],
          after:
            'This is school induction, written for a machine: each case is a separate, named goal (`case zero`, `case succ`).',
        },
        {
          kind: 'example',
          id: 'proofCases',
          title: 'Proof by cases',
          intro:
            '[[cases|cases]] examines every possible shape of a value: `true` or `false` for a Bool, the left or right side for an `∨`.',
          steps: [
            'b is a Bool: two cases, false and true, each closed by rfl.',
            'h : P ∨ Q. We do not know which one holds: we handle both cases.',
            'Case inl: we have hp : P. Q ∨ P holds by its right side.',
            'Case inr: we have hq : Q. Q ∨ P holds by its left side.',
          ],
        },
        {
          kind: 'example',
          id: 'proofHave',
          title: 'have: an intermediate step',
          intro:
            '[[have|have]] proves an intermediate result and adds it to the context, like "first note that…" in a written proof.',
          steps: [
            'hb : b + 2 > 1 is now available. We rewrite a with h.',
            'The goal is exactly hb.',
          ],
        },
        {
          kind: 'example',
          id: 'proofSuffices',
          title: 'suffices: "it is enough to show that…"',
          intro:
            '`suffices h : statement by …` says: if we had h, we would conclude like this; h remains to be proved.',
          steps: ['n > 0 remains to be proved, which follows from h : n > 5.'],
        },
        {
          kind: 'example',
          id: 'proofCalc',
          title: 'calc: a chain of equalities',
          intro:
            '[[calc|calc]] writes a proof as on a blackboard: a sequence of equalities (or inequalities), each justified. `_` stands for the right side of the previous line.',
        },
        {
          kind: 'note',
          tone: 'tip',
          title: 'A method for a new proof',
          text: '1. Read the statement: hypotheses, conclusion. 2. Write `by` then `sorry` and look at the goal. 3. Choose by its shape: a → (intro), an ∧ (constructor), an ∨ or an ∃ in a hypothesis (cases, obtain), an arbitrary number (induction), an equality that computes (rfl, simp), arithmetic (omega). 4. Move one tactic at a time, reading the goal again after each.',
        },
      ],
    },
    {
      id: 'mathlib',
      title: 'Mathlib, the mathematical library',
      minutes: 60,
      outcomes: [
        'find the lemma you need (exact?, apply?, search by name, by shape or in natural language);',
        'use a few classic theorems and the norm_num, ring, linarith, positivity tactics;',
        'know how to contribute to Mathlib.',
      ],
      blocks: [
        {
          kind: 'p',
          text: '[[mathlib|Mathlib]] is the mathematical library of the Lean community: algebra, analysis, topology, number theory, probability… In the version checked here, Lean Visual Lab’s index counts about 245,000 declarations in it, nearly 190,000 of them theorems and lemmas. It starts with `import Mathlib` and brings the real numbers `ℝ`, the rationals `ℚ`, the complex numbers `ℂ`.',
        },
        {
          kind: 'example',
          id: 'mathlibExact',
          title: 'Finding a lemma with exact?',
          intro:
            '[[exact-search|exact?]] searches everything imported for a lemma that closes the goal, and suggests the line to write. `apply?` suggests lemmas that move the goal forward, and `rw?` rewrites.',
          after:
            'Lean answers "Try this: exact Nat.add_comm a b" (in the editor, a click replaces `exact?` with this line; "[apply]" is that button’s trace in plain text). Then replace `exact?` with the suggestion: the search is slow, it must not stay in the file.',
        },
        {
          kind: 'list',
          items: [
            'Lean Visual Lab’s Library: "Search all of Mathlib" finds a name or words in statements, offline; "Search by statement shape" asks Lean (#find) for theorems whose conclusion has a given shape, such as `_ + _ = _ + _`.',
            'Mathlib’s online documentation: leanprover-community.github.io/mathlib4_docs, with a search by name.',
            'Loogle (loogle.lean-lang.org): a search by statement shape and by constants, online.',
            'Natural-language searches built on language models, such as LeanSearch (leansearch.net): you describe the result in English ("the sum of two even numbers is even"). Their answers are leads: only Lean confirms that a name exists and fits.',
            'Guessing the name: Mathlib follows conventions. `mul_comm` (a * b = b * a), `add_le_add` (a ≤ b → c ≤ d → a + c ≤ b + d), `Nat.succ_le_of_lt`… The name describes the statement, from the conclusion to the hypotheses.',
          ],
        },
        {
          kind: 'example',
          id: 'mathlibClassics',
          title: 'A few classic theorems',
          intro:
            'Commutativity, the triangle inequality, a square is non-negative, there are infinitely many primes: each is already a Mathlib theorem, applied to its arguments.',
          after:
            'The statement of `abs_add_le` is very general: it holds in every lattice-ordered abelian group (`[Lattice α] [AddCommGroup α]`…), so for ℤ, ℚ and ℝ at once. Arguments in brackets are class instances, found automatically.',
        },
        {
          kind: 'example',
          id: 'mathlibTactics',
          title: 'Mathlib tactics',
          intro:
            '[[mathlib-tactics|norm_num]] computes with numbers; `ring` proves commutative ring identities; `linarith` combines linear inequalities; `positivity` proves that an expression is positive; `omega` is still available for integers.',
        },
        {
          kind: 'note',
          tone: 'info',
          title: 'Contributing to Mathlib (going further)',
          text: 'Mathlib accepts contributions as pull requests on GitHub (leanprover-community/mathlib4). Before writing: present your idea on the community Zulip (leanprover.zulipchat.com), read the contribution guide and the naming and style conventions on leanprover-community.github.io. Each addition is reviewed by maintainers, must compile with all of Mathlib and pass the linters. Start small: a missing lemma, a docstring.',
        },
      ],
    },
    {
      id: 'exercises',
      title: 'Progressive exercises with solutions',
      minutes: 180,
      outcomes: [
        'prove statements of increasing difficulty on your own;',
        'write a proof by induction on numbers and on lists;',
        'choose the tactic that fits the shape of the goal.',
      ],
      blocks: [
        {
          kind: 'p',
          text: 'Each exercise is a Lean statement ending with `sorry` ("proof to come", which Lean accepts while reporting it). Replace `sorry` with a proof. Really search before opening the hint, then the solution: it details the reasoning and the proof state at each step. Tick "I solved it" to follow your progress (kept on this computer).',
        },
        {
          kind: 'exercise',
          id: 'ex1',
          solution: 'ex1Sol',
          level: 1,
          title: 'n + 0 = n',
          statement: 'Prove that adding zero on the right changes nothing.',
          hint: 'Nat addition is defined by recursion on its second argument: n + 0 computes.',
          steps: ['The goal n + 0 = n reduces to n = n by computation.'],
          reasoning: [
            'In Lean, `n + 0` is defined to be `n`: it is the first rule of addition. Both sides are therefore equal by definition, and `rfl` is enough.',
            'This is not the case for `0 + n`: that is the next exercise.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex2',
          solution: 'ex2Sol',
          level: 1,
          title: '0 + n = n',
          statement: 'Prove that adding zero on the left changes nothing.',
          hint: 'Here `rfl` fails: n is unknown, and addition computes on its second argument. Reason by induction on n.',
          steps: [
            'Induction on n.',
            'Case zero: 0 + 0 = 0 computes.',
            'Case succ: with ih : 0 + k = k, we want 0 + (k + 1) = k + 1. Nat.add_succ brings the goal to (0 + k) + 1 = k + 1, and ih finishes it.',
          ],
          reasoning: [
            'The second argument of the addition is n, a variable: Lean cannot compute `0 + n`. Induction is needed.',
            'For 0: `0 + 0` computes to `0`. For k + 1: `0 + (k + 1)` is `(0 + k) + 1` by definition (lemma `Nat.add_succ`), then the induction hypothesis replaces `0 + k` with `k`.',
            'Several rewrites fit on one line: `rw [Nat.add_succ, ih]`.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex3',
          solution: 'ex3Sol',
          level: 1,
          title: 'Double, the common thread',
          statement: 'Prove that `double n` is `n + n`.',
          hint: '`unfold double` replaces double with its definition; linear arithmetic is left.',
          steps: [
            'The goal mentions double, our own function: omega does not know it.',
            'After unfold, 2 * n = n + n is left: linear arithmetic for omega.',
          ],
          reasoning: [
            'Automatic tactics do not see through your definitions. `unfold double` (or `simp [double]`) opens them.',
            '`2 * n = n + n` is linear (multiplication by a constant): `omega` proves it.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex4',
          solution: 'ex4Sol',
          level: 1,
          title: 'Swapping an "and"',
          statement: 'Prove that P ∧ Q implies Q ∧ P, in tactic mode.',
          hint: 'intro for the implication; `obtain ⟨hp, hq⟩ := h` splits an "and" hypothesis into its two proofs.',
          steps: [
            'An implication: we assume P ∧ Q.',
            'h : P ∧ Q contains two proofs; obtain separates them.',
            'We have hp : P and hq : Q; ⟨hq, hp⟩ is a proof of Q ∧ P.',
          ],
          reasoning: [
            'A proof of `P ∧ Q` is a pair: taking it apart gives its two components. A proof of `Q ∧ P` is the pair in the other order.',
            'One-line variant, in term mode: `fun ⟨hp, hq⟩ => ⟨hq, hp⟩`.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex5',
          solution: 'ex5Sol',
          level: 1,
          title: 'A square equal to 49',
          statement: 'Prove that there is a natural number whose square is 49.',
          hint: 'For an ∃, give the witness and the proof that it works.',
          reasoning: [
            'The witness is 7. `7 * 7 = 49` remains to be proved, which computes: `rfl`.',
            'Other ways: `refine ⟨7, ?_⟩` then `rfl`, or `exists 7`.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex6',
          solution: 'ex6Sol',
          level: 2,
          title: 'The sum of a concatenation',
          statement:
            'With the `somme` function of the common thread, prove that the sum of two lists put end to end is the sum of the sums.',
          hint: 'Induction on the first list (cases `nil` and `cons x xs`). `simp [somme]` unfolds the definition; finish the arithmetic with omega.',
          steps: [
            'Induction on l₁: a list is either empty or x :: xs.',
            'Case nil: [] ++ l₂ = l₂ and somme [] = 0: simp finishes.',
            'Case cons: simp unfolds somme and uses ih.',
            'x + (somme xs + somme l₂) = x + somme xs + somme l₂ is left: associativity, for omega.',
          ],
          reasoning: [
            'We reason on the structure of l₁, like an induction on numbers: the empty list plays the role of 0, and `x :: xs` that of k + 1.',
            'For `x :: xs`, `(x :: xs) ++ l₂` is `x :: (xs ++ l₂)`, whose sum is `x + somme (xs ++ l₂)`, that is `x + (somme xs + somme l₂)` by the induction hypothesis.',
            'Only regrouping the terms is left: `omega`.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex7',
          solution: 'ex7Sol',
          level: 2,
          title: 'map keeps the length',
          statement: 'Prove that applying a function to each element of a list keeps its length.',
          hint: 'Induction on l. `simp only [List.map, List.length]` unfolds exactly these two definitions.',
          steps: [
            'Case nil: both sides compute to 0.',
            'Case cons: we unfold map and length.',
            '(List.map f xs).length + 1 = xs.length + 1 is left: rw [ih].',
          ],
          reasoning: [
            '`simp only [...]` uses only the given lemmas: you see exactly what changes, unlike `simp`, which tries hundreds.',
            'Mathlib and the standard library already have this result: `List.length_map`. `simp` alone would find it; redoing it teaches the method.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex8',
          solution: 'ex8Sol',
          level: 2,
          title: 'A chain of inequalities',
          statement:
            'Prove a + 1 ≤ c from a ≤ b and b < c, with a calc (omega would do it in one word, but the exercise is writing the chain).',
          hint: 'On Nat, b < c means b + 1 ≤ c. `Nat.add_le_add_right h₁ 1` proves a + 1 ≤ b + 1.',
          reasoning: [
            'First step: adding 1 to both sides of a ≤ b gives a + 1 ≤ b + 1.',
            'Second step: b + 1 ≤ c is the very definition of b < c in Nat, so h₂ fits as it is.',
            '`calc` chains ≤ and ≤ (or ≤ and <) by itself, thanks to transitivity.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex9',
          solution: 'ex9Sol',
          level: 3,
          title: 'Reversing a list keeps its length',
          statement:
            'With the `retourner` function of the common thread, prove that the reversed list has the same length.',
          hint: 'Induction on l. In the cons case, first prove with `have` that the length of `retourner (x :: xs)` is that of `retourner xs` plus 1.',
          steps: [
            'Case cons, with ih on xs. The length of retourner (x :: xs) is not yet expressed with that of retourner xs.',
            'h links the two. We rewrite the goal with h, then ih.',
            'xs.length + 1 = (x :: xs).length is left: true by definition of length.',
          ],
          reasoning: [
            '`retourner (x :: xs)` is `retourner xs ++ [x]`; its length is therefore `(retourner xs).length + 1` (simp sees it with the definition and `List.length_append`).',
            'Writing this fact with `have` splits the difficulty: once h is obtained, ih and a rewrite are enough.',
            'This is the general method for longer proofs: isolate the small facts, prove them apart, then assemble them.',
          ],
        },
        {
          kind: 'exercise',
          id: 'ex10',
          solution: 'ex10Sol',
          level: 3,
          title: 'With Mathlib: x ≤ x² when x ≥ 1',
          statement: 'On the real numbers (Mathlib), prove that x ≤ x² when 1 ≤ x.',
          hint: '`nlinarith` is linarith with products of hypotheses. Give it h.',
          reasoning: [
            'x² − x = x (x − 1), a product of two non-negative numbers when x ≥ 1. nlinarith multiplies hypotheses together (here (x − 1) ≥ 0 by itself and by x) and looks for a linear combination.',
            'A hand proof is possible: `have h0 : 0 ≤ x := by linarith`, then `calc x = x * 1 := by ring`, `_ ≤ x * x := by gcongr` and `_ = x ^ 2 := by ring`.',
          ],
        },
      ],
    },
    {
      id: 'further',
      title: 'Going further',
      minutes: 60,
      outcomes: [
        'write recursive functions, with match and a termination proof;',
        'use do notation, IO and the Option monad;',
        'create a simple tactic and notation;',
        'know where to learn next.',
      ],
      blocks: [
        {
          kind: 'example',
          id: 'recursionMatch',
          title: 'Recursion and pattern matching (match)',
          intro:
            'A function is defined by cases on the shape of its argument ([[match|match]]). Lean must know that it [[termination|terminates]]: this is automatic when each call is on a piece of the argument; otherwise, `termination_by` and `decreasing_by` say why.',
        },
        {
          kind: 'example',
          id: 'doNotation',
          title: 'do notation and effects (IO)',
          intro:
            '`do` notation writes a sequence of steps: `let mut` (a variable that can change, locally), `for`, `return`. `IO` is the type of programs that act on the world (print, read a file). `#eval main` runs the program.',
          after:
            '`Id.run do` allows this imperative style in a pure function: Lean translates it into recursion. A real executable is compiled with `lake build` and a `main` function.',
        },
        {
          kind: 'example',
          id: 'optionMonad',
          title: 'Monads: the example of Option',
          intro:
            'A [[monad|monad]] describes how to chain computations that have an effect. With Option, the effect is "may fail": `let x ← diviser a b` continues with x if the result is `some x`, and stops everything at the first `none`.',
        },
        {
          kind: 'example',
          id: 'macros',
          title: 'Metaprogramming: tactics and notations',
          intro:
            'Lean is written in Lean, and can be extended from a file. A [[macro|macro]] defines new syntax in terms of existing syntax; here, a tactic that tries several tactics in turn.',
          after:
            'Going further: `syntax` and `macro_rules` for richer syntax, `elab` for a tactic that inspects the goal (the book "Metaprogramming in Lean 4").',
        },
        {
          kind: 'example',
          id: 'aesopDecide',
          title: 'Advanced automation',
          intro:
            '[[aesop|aesop]] searches for a proof by combining rules (logic, simp, constructors); `decide` computes the truth of a decidable statement; `norm_num` also proves that a number is prime.',
          after:
            '`polyrith` (Mathlib) finds the coefficients of a proof by combining polynomial equalities, but it queries an online computation service (SageMath): it is not used here. It writes a `linear_combination …` line, which is checked offline.',
        },
        {
          kind: 'list',
          items: [
            'Lean’s official site: lean-lang.org (installation, documentation, news).',
            'Theorem Proving in Lean 4 (TPIL4), the reference manual on proofs: lean-lang.org/theorem_proving_in_lean4.',
            'Mathematics in Lean, by Jeremy Avigad and Patrick Massot, to do mathematics with Mathlib: leanprover-community.github.io/mathematics_in_lean.',
            'Functional Programming in Lean, by David Thrane Christiansen, for Lean as a programming language: lean-lang.org/functional_programming_in_lean.',
            'The Natural Number Game, to practise proofs on Nat in the browser: adam.math.hhu.de.',
            'The community: leanprover-community.github.io (Mathlib’s site) and the Zulip leanprover.zulipchat.com, where you ask your questions ("new members" channel).',
            'Lean’s code and releases: github.com/leanprover/lean4 (release notes of each version).',
          ],
        },
        {
          kind: 'note',
          tone: 'info',
          title: 'Addresses are not links',
          text: 'In the desktop application, addresses are shown as text so as not to leave the window: copy them into your browser.',
        },
      ],
    },
    {
      id: 'pitfalls',
      title: 'Common errors and points of attention',
      minutes: 45,
      outcomes: [
        'understand why Lean is demanding at first;',
        'recognise the most common error messages and know what to do.',
      ],
      blocks: [
        {
          kind: 'p',
          text: 'Lean is known to be hard at first, for good reasons. The [[kernel|kernel]] lets no gap through: an "obviously" must be justified. Types are strict: `Nat` is not `Int`, and `2` does not mean the same in ℕ and in ℝ. Universes and implicit arguments show up in messages. Equality "by definition" (which `rfl` sees) is not equality "by proof" (which must be rewritten). And the messages describe what Lean saw, not what you meant. Here are the most common ones, with Lean’s exact answer.',
        },
        {
          kind: 'pitfall',
          id: 'errTypeMismatch',
          title: 'Type mismatch',
          why: 'The value does not have the announced type: here a string where a Nat is expected. Lean says what it found (has type) and what it expected (but is expected to have type).',
          fix: 'Compare the two types of the message. Fix the value, or the announced type, or add a conversion (`(n : Int)`, `toString n`).',
        },
        {
          kind: 'pitfall',
          id: 'errUnknown',
          title: 'Unknown identifier',
          why: 'The name does not exist at this point: a typo, a declaration placed lower in the file (Lean reads top to bottom), a namespace not opened, or a missing import.',
          fix: 'Check the spelling and the order of declarations. For a name in a namespace: full name (`Fondamentaux.double`) or `open Fondamentaux`.',
        },
        {
          kind: 'pitfall',
          id: 'errRfl',
          title: 'The rfl tactic failed',
          why: 'The two sides are not equal by mere computation. `a + b` and `b + a` are equal, but this needs a proof (commutativity), not a computation: a and b are variables.',
          fix: 'Use a lemma (`rw [Nat.add_comm]`, `exact Nat.add_comm a b`) or a tactic (`omega`, `simp`, `ring` with Mathlib).',
        },
        {
          kind: 'pitfall',
          id: 'errUnsolved',
          title: 'unsolved goals',
          why: 'The proof stops while goals remain. Here constructor created two, and only the first is proved: Lean shows the one left (case right).',
          fix: 'Read the remaining goal shown in the message and add the tactic that closes it. `·` bullets avoid forgetting a goal.',
        },
        {
          kind: 'pitfall',
          id: 'errNoRepr',
          title: 'could not synthesize a Repr or ToString instance',
          why: '`#eval` must print the result, and Lean cannot print a function (nor a structure without `deriving Repr`). It is a missing class instance.',
          fix: 'Evaluate the function on an argument (`#eval f 3`), or add `deriving Repr` to your structure.',
        },
        {
          kind: 'pitfall',
          id: 'errTermination',
          title: 'fail to show termination',
          why: 'Lean rejects a recursive function it cannot see stopping: a looping function would let you prove anything. Here the argument grows (n + 1) instead of decreasing.',
          fix: 'Make the argument decrease, or give a decreasing measure with `termination_by` (and its proof with `decreasing_by`), like `chiffres` in chapter 8.',
        },
        {
          kind: 'pitfall',
          id: 'errNoImport',
          title: 'Unknown identifier, for lack of an import',
          why: 'The real numbers and almost all mathematical theorems come from Mathlib. Without `import Mathlib`, they do not exist.',
          fix: 'Add `import Mathlib` as the first line, in a project that depends on Mathlib (such as mathlib-demo).',
        },
        {
          kind: 'pitfall',
          id: 'errAutoImplicit',
          title: 'The automatic variables trap',
          why: 'Without Mathlib, `ℝ` does not exist, but Lean does not say so: in a statement, an unknown one-letter name becomes an automatic implicit argument ([[auto-implicit|autoImplicit]]). `ℝ` is then an arbitrary type, with no addition with a Nat, hence this puzzling message.',
          fix: 'Add the missing import. Many projects turn this behaviour off: `set_option autoImplicit false` (Mathlib’s setting).',
        },
        {
          kind: 'pitfall',
          id: 'errLean3',
          title: 'Lean 3 code',
          why: '`begin … end`, `refl` and `ℕ` without Mathlib come from Lean 3: Lean 4 does not know them. The messages (unknown begin, end with no scope) do not say "this is Lean 3".',
          fix: 'Write `by` followed by indented tactics, `rfl` instead of `refl`, `Nat` instead of `nat`. Be wary of old online answers (before 2023).',
        },
        {
          kind: 'pitfall',
          id: 'errSorry',
          title: 'declaration uses sorry',
          why: '`sorry` admits any goal without proof. Lean accepts the file but reports it: the declaration is not proved, and neither is anything that uses it.',
          fix: 'It is normal while writing a proof. A finished proof must no longer contain `sorry`; `#print axioms name` lists what a theorem depends on (`sorryAx` betrays a gap).',
        },
        {
          kind: 'pitfall',
          id: 'errNatSub',
          title: 'Nat subtraction',
          why: 'No error here, and that is the trap: in Nat, 3 − 5 is 0. This file is accepted, and the same computation in Int gives 3.',
          fix: 'Work in Int (or ℝ) as soon as a subtraction may become negative. omega knows this rule; your statements must take it into account (often with a hypothesis b ≤ a).',
        },
        {
          kind: 'note',
          tone: 'tip',
          title: 'When you are stuck',
          text: 'Read the goal again (it changes at every line). Replace the end of the proof with `sorry` to isolate the blocking step. Try `exact?`. Look for the lemma in the Library. Add a `have` for the intermediate step. And ask on Lean’s Zulip, with a minimal example that compiles (an "MWE"): the community is welcoming.',
        },
      ],
    },
  ],
};

/** Glossary entries added for the tutorial; linked from its texts by id. */
const glossaryFr: GlossaryEntry[] = [
  {
    id: 'type',
    term: 'Type',
    definition:
      'Le type des types de données : `Nat`, `String`, `List Nat` sont de type `Type`. En Lean, toute expression a un type, que `#check` affiche. Un type dit ce qu’une valeur est, et Lean refuse de mélanger des types différents sans conversion.',
  },
  {
    id: 'universe',
    term: 'Univers (Type u)',
    definition:
      'Les étages de la hiérarchie des types : `Prop` et `Type` (aussi noté `Type 0`) sont de type `Type 1`, qui est de type `Type 2`, etc. Cette hiérarchie évite les paradoxes du type « l’ensemble de tous les ensembles ». `Type u` désigne un étage quelconque ; on le croise dans les énoncés très généraux.',
  },
  {
    id: 'def',
    term: 'def',
    definition:
      'Mot-clé qui définit une valeur ou une fonction : `def carre (n : Nat) : Nat := n * n`. Une définition peut être calculée (`#eval carre 3`) et dépliée dans les preuves (`unfold carre`, `simp [carre]`).',
  },
  {
    id: 'example',
    term: 'example',
    definition:
      'Comme `theorem`, mais sans nom : Lean vérifie la preuve puis l’oublie. Pratique pour s’exercer ou tester une tactique.',
  },
  {
    id: 'eval',
    term: '#eval',
    definition:
      'Commande qui calcule une expression et affiche son résultat : `#eval 2 + 3` affiche `5`. Elle exécute aussi les programmes `IO` (`#eval main`). Elle n’accepte que ce que Lean sait afficher (instance `Repr` ou `ToString`).',
  },
  {
    id: 'check',
    term: '#check',
    definition:
      'Commande qui affiche le type d’une expression, sans la calculer : `#check Nat.add_comm` montre l’énoncé du théorème. `#check @nom` montre aussi les arguments implicites.',
  },
  {
    id: 'namespace',
    term: 'namespace / end',
    definition:
      '`namespace Fondamentaux` fait précéder les noms suivants de `Fondamentaux.`, jusqu’à `end Fondamentaux`. `open Fondamentaux` permet ensuite d’utiliser les noms courts. `section … end` délimite, sans préfixe, la portée des `variable` et des `open`.',
  },
  {
    id: 'docstring',
    term: 'Docstring',
    definition:
      'Commentaire de documentation `/-- … -/` placé juste avant une déclaration : l’éditeur l’affiche au survol du nom, et la documentation de Mathlib en est faite. `/-! … -/` documente le fichier entier (commentaire de module). `--` est un simple commentaire de fin de ligne.',
  },
  {
    id: 'import',
    term: 'import',
    definition:
      'Commande qui rend disponibles les déclarations d’autres fichiers : `import Mathlib` charge toute la bibliothèque. Les `import` doivent être en tête de fichier, avant toute autre commande.',
  },
  {
    id: 'simp',
    term: 'simp',
    definition:
      'Tactique de simplification : réécrit le but avec les lemmes marqués `@[simp]` (des centaines), et le ferme s’il devient évident. `simp [f, h]` ajoute la définition f et l’hypothèse h ; `simp only [...]` n’utilise que les lemmes donnés ; `simp at h` simplifie une hypothèse.',
  },
  {
    id: 'omega',
    term: 'omega',
    definition:
      'Tactique de décision pour l’arithmétique linéaire sur `Nat` et `Int` : égalités, inégalités, additions, soustractions (tronquées dans Nat), multiplications et divisions par une constante. Elle prouve ou échoue, sans rien laisser.',
  },
  {
    id: 'induction',
    term: 'induction',
    definition:
      'Tactique de preuve par récurrence : `induction n with | zero => … | succ k ih => …`. Elle crée un but par constructeur du type (0 et k + 1 pour Nat, [] et x :: xs pour List), avec l’hypothèse de récurrence ih dans les cas récursifs.',
  },
  {
    id: 'cases',
    term: 'cases / obtain',
    definition:
      'Tactiques d’analyse par cas : `cases h` traite chaque forme possible de h (les deux côtés d’un ∨, true et false pour un Bool) ; `obtain ⟨x, hx⟩ := h` défait un ∃ ou un ∧ en ses morceaux.',
  },
  {
    id: 'have',
    term: 'have / suffices',
    definition:
      '`have h : énoncé := preuve` (ou `by …`) prouve un résultat intermédiaire et l’ajoute au contexte. `suffices h : énoncé by …` conclut à partir de h, puis demande de prouver h. Deux façons de découper une preuve.',
  },
  {
    id: 'calc',
    term: 'calc',
    definition:
      'Preuve par chaîne d’égalités ou d’inégalités, chacune justifiée : `calc a = b := p₁` puis `_ ≤ c := p₂`. `_` désigne le terme de droite de la ligne précédente ; Lean combine les étapes par transitivité.',
  },
  {
    id: 'sorry',
    term: 'sorry',
    definition:
      'Mot-clé qui admet un but sans preuve, pour avancer pendant l’écriture. Lean l’accepte avec l’avertissement « declaration uses sorry ». Une preuve terminée n’en contient aucun ; `#print axioms` révèle `sorryAx` s’il en reste.',
  },
  {
    id: 'structure',
    term: 'structure',
    definition:
      'Type formé de champs nommés : `structure Point where x : Int y : Int`. On construit avec `{ x := 1, y := 2 }` ou `⟨1, 2⟩`, on lit avec `p.x`. `deriving Repr` permet de l’afficher avec `#eval`.',
  },
  {
    id: 'class',
    term: 'Classe et instance',
    definition:
      'Une classe (`class`) déclare des opérations qu’un type peut fournir (comme `Add` pour `+`) ; une instance (`instance`) les fournit pour un type précis. Lean trouve l’instance tout seul d’après le type (résolution d’instances) ; « failed to synthesize » signale qu’il n’en a pas trouvé.',
  },
  {
    id: 'forall',
    term: '∀ (pour tout)',
    definition:
      '`∀ n : Nat, P n` : P est vrai pour tout n. Une preuve est une fonction qui, à chaque n, associe une preuve de P n ; en mode tactique, `intro n` commence la preuve. Tapé \\forall.',
  },
  {
    id: 'exists',
    term: '∃ (il existe)',
    definition:
      '`∃ n : Nat, P n` : il existe un n qui vérifie P. Une preuve est un couple `⟨témoin, preuve⟩` ; `exists 3` ou `refine ⟨3, ?_⟩` en mode tactique. Pour utiliser une hypothèse ∃ : `obtain ⟨n, hn⟩ := h`. Tapé \\exists.',
  },
  {
    id: 'implication',
    term: '→ (implication, fonction)',
    definition:
      'Le même symbole sert pour les fonctions (`Nat → Nat`) et pour l’implication (`P → Q`) : une preuve de P → Q est une fonction qui transforme une preuve de P en preuve de Q. `intro hp` suppose P. Tapé \\to.',
  },
  {
    id: 'iff',
    term: '↔ (équivalence)',
    definition:
      '`P ↔ Q` : P et Q sont équivalents. Une preuve est un couple d’implications `⟨P → Q, Q → P⟩` ; `constructor` le découpe en deux buts. `rw [h]` réécrit aussi avec une équivalence. Tapé \\iff.',
  },
  {
    id: 'not',
    term: '¬ (négation), False',
    definition:
      '`¬P` est défini comme `P → False` : supposer P mène à une contradiction. `False` est l’énoncé qui n’a aucune preuve. Pour prouver ¬P : `intro hp` puis dériver `False`. Tapé \\not.',
  },
  {
    id: 'list',
    term: 'List',
    definition:
      '`List α` : liste finie d’éléments de type α. `[]` est la liste vide, `x :: xs` ajoute x en tête, `l₁ ++ l₂` concatène. Les preuves sur les listes se font par récurrence (cas `nil` et `cons`).',
  },
  {
    id: 'option',
    term: 'Option',
    definition:
      '`Option α` : soit `none` (pas de valeur), soit `some a`. Sert pour les fonctions qui peuvent échouer (`[].head?` vaut `none`), à la place d’une valeur « nulle ». C’est aussi une monade : `do` enchaîne des calculs qui peuvent échouer.',
  },
  {
    id: 'prod',
    term: 'Prod et Sigma',
    definition:
      '`α × β` (Prod) : un couple `(a, b)`, lu avec `.1` et `.2`. `(a : α) × β a` (Sigma) : un couple dont le type du second élément dépend de la valeur du premier. Leurs versions pour les énoncés sont ∧ et ∃.',
  },
  {
    id: 'kernel',
    term: 'Noyau (kernel)',
    definition:
      'La petite partie de Lean qui vérifie, en dernier, chaque preuve. Les tactiques, l’élaboration et l’automatisation peuvent se tromper ou être complexes : le noyau, lui, est simple et contrôle le terme de preuve final. C’est lui qui donne la garantie formelle.',
  },
  {
    id: 'term-mode',
    term: 'Mode terme et mode tactique',
    definition:
      'Deux façons d’écrire une preuve. En mode terme, on écrit directement la preuve comme une valeur (`⟨hq, hp⟩`, `fun h => …`). En mode tactique, après `by`, on donne des instructions qui transforment le but pas à pas. On peut passer de l’un à l’autre (`exact` en tactique, `by` dans un terme).',
  },
  {
    id: 'implicit',
    term: 'Argument implicite',
    definition:
      'Argument entre accolades `{α : Type}` que Lean devine à partir des autres arguments ou du but. Entre crochets `[inst : Add α]`, c’est une instance de classe, trouvée par résolution. `@f` rend tous les arguments explicites.',
  },
  {
    id: 'auto-implicit',
    term: 'autoImplicit',
    definition:
      'Option de Lean, active par défaut : dans un énoncé, un nom inconnu court (une lettre, éventuellement avec indice) devient un argument implicite automatique. Pratique, mais une faute de frappe ou un import manquant produit alors des messages déroutants. Mathlib la désactive : `set_option autoImplicit false`.',
  },
  {
    id: 'lean3',
    term: 'Lean 3',
    definition:
      'L’ancienne version de Lean, abandonnée : Mathlib a été entièrement portée vers Lean 4 (portage terminé en 2023). On reconnaît le code Lean 3 à `begin … end`, `refl`, `nat`, `assume`. Il ne fonctionne pas avec Lean 4.',
  },
  {
    id: 'toolchain',
    term: 'Toolchain (lean-toolchain)',
    definition:
      'Une version précise de Lean (compilateur, serveur de langage, lake), comme `leanprover/lean4:v4.37.0-rc2`. Le fichier `lean-toolchain` d’un projet la fixe ; elan l’installe et l’utilise automatiquement dans ce dossier.',
  },
  {
    id: 'exact-search',
    term: 'exact? / apply? / rw?',
    definition:
      'Tactiques de recherche : `exact?` cherche un lemme qui ferme le but, `apply?` des lemmes qui le font avancer, `rw?` des réécritures. Elles proposent « Try this: … » ; on remplace alors la recherche par la ligne trouvée, car elle est lente.',
  },
  {
    id: 'mathlib-tactics',
    term: 'norm_num, ring, linarith, positivity',
    definition:
      'Tactiques de Mathlib : `norm_num` calcule sur des nombres explicites (et prouve qu’un nombre est premier) ; `ring` prouve les identités d’anneau commutatif ; `linarith` combine des inégalités linéaires (`nlinarith` aussi des produits) ; `positivity` prouve 0 ≤ e ou 0 < e.',
  },
  {
    id: 'aesop',
    term: 'aesop',
    definition:
      'Tactique d’automatisation générale de Mathlib : elle cherche une preuve en combinant des règles (logique, simp, constructeurs, lemmes marqués `@[aesop]`). Utile pour les buts « de routine ».',
  },
  {
    id: 'monad',
    term: 'Monade, do, IO',
    definition:
      'Une monade décrit comment enchaîner des calculs qui ont un effet : Option (peut échouer), IO (agit sur le monde), État… La notation `do` les écrit comme une suite d’étapes (`let x ← …`, `let mut`, `for`, `return`).',
  },
  {
    id: 'macro',
    term: 'Macro et métaprogrammation',
    definition:
      'Lean peut être étendu depuis un fichier Lean. `macro` définit une nouvelle syntaxe (une tactique, une notation) traduite en syntaxe existante ; `syntax`, `macro_rules` et `elab` vont plus loin. Les tactiques de Mathlib sont écrites ainsi.',
  },
  {
    id: 'match',
    term: 'match (filtrage)',
    definition:
      'Définit une valeur selon la forme d’une autre : `match l with | [] => … | x :: xs => …`. Une fonction peut aussi être écrite directement par cas (`| 0 => … | n + 1 => …`). Lean vérifie que tous les cas sont traités.',
  },
  {
    id: 'termination',
    term: 'Terminaison',
    definition:
      'Lean exige que toute fonction récursive s’arrête, sinon elle permettrait de prouver n’importe quoi. C’est automatique quand chaque appel porte sur une partie de l’argument ; sinon, `termination_by` donne une mesure qui décroît et `decreasing_by` le prouve. `partial def` évite la question, mais la fonction ne peut plus servir dans les preuves.',
  },
];

const glossaryEn: GlossaryEntry[] = [
  {
    id: 'type',
    term: 'Type',
    definition:
      'The type of data types: `Nat`, `String`, `List Nat` have type `Type`. In Lean every expression has a type, which `#check` shows. A type says what a value is, and Lean refuses to mix different types without a conversion.',
  },
  {
    id: 'universe',
    term: 'Universe (Type u)',
    definition:
      'The levels of the type hierarchy: `Prop` and `Type` (also written `Type 0`) have type `Type 1`, which has type `Type 2`, and so on. This hierarchy avoids paradoxes like "the set of all sets". `Type u` stands for any level; you meet it in very general statements.',
  },
  {
    id: 'def',
    term: 'def',
    definition:
      'Keyword that defines a value or a function: `def carre (n : Nat) : Nat := n * n`. A definition can be computed (`#eval carre 3`) and unfolded in proofs (`unfold carre`, `simp [carre]`).',
  },
  {
    id: 'example',
    term: 'example',
    definition:
      'Like `theorem`, but without a name: Lean checks the proof then forgets it. Handy to practise or test a tactic.',
  },
  {
    id: 'eval',
    term: '#eval',
    definition:
      'Command that computes an expression and prints its result: `#eval 2 + 3` prints `5`. It also runs `IO` programs (`#eval main`). It only accepts what Lean can print (a `Repr` or `ToString` instance).',
  },
  {
    id: 'check',
    term: '#check',
    definition:
      'Command that shows the type of an expression, without computing it: `#check Nat.add_comm` shows the theorem’s statement. `#check @name` also shows the implicit arguments.',
  },
  {
    id: 'namespace',
    term: 'namespace / end',
    definition:
      '`namespace Fondamentaux` prefixes the next names with `Fondamentaux.`, until `end Fondamentaux`. `open Fondamentaux` then allows the short names. `section … end` delimits, without a prefix, the scope of `variable` and `open`.',
  },
  {
    id: 'docstring',
    term: 'Docstring',
    definition:
      'Documentation comment `/-- … -/` placed just before a declaration: the editor shows it when hovering the name, and Mathlib’s documentation is made of them. `/-! … -/` documents the whole file (module comment). `--` is a plain end-of-line comment.',
  },
  {
    id: 'import',
    term: 'import',
    definition:
      'Command that makes the declarations of other files available: `import Mathlib` loads the whole library. `import` lines must be at the top of the file, before any other command.',
  },
  {
    id: 'simp',
    term: 'simp',
    definition:
      'Simplification tactic: rewrites the goal with the lemmas tagged `@[simp]` (hundreds), and closes it if it becomes obvious. `simp [f, h]` adds the definition f and hypothesis h; `simp only [...]` uses only the given lemmas; `simp at h` simplifies a hypothesis.',
  },
  {
    id: 'omega',
    term: 'omega',
    definition:
      'Decision tactic for linear arithmetic on `Nat` and `Int`: equalities, inequalities, additions, subtractions (truncated in Nat), multiplications and divisions by a constant. It proves or fails, leaving nothing behind.',
  },
  {
    id: 'induction',
    term: 'induction',
    definition:
      'Proof by induction tactic: `induction n with | zero => … | succ k ih => …`. It creates one goal per constructor of the type (0 and k + 1 for Nat, [] and x :: xs for List), with the induction hypothesis ih in the recursive cases.',
  },
  {
    id: 'cases',
    term: 'cases / obtain',
    definition:
      'Case analysis tactics: `cases h` handles each possible shape of h (both sides of an ∨, true and false for a Bool); `obtain ⟨x, hx⟩ := h` takes an ∃ or an ∧ apart.',
  },
  {
    id: 'have',
    term: 'have / suffices',
    definition:
      '`have h : statement := proof` (or `by …`) proves an intermediate result and adds it to the context. `suffices h : statement by …` concludes from h, then asks to prove h. Two ways of splitting a proof.',
  },
  {
    id: 'calc',
    term: 'calc',
    definition:
      'Proof by a chain of equalities or inequalities, each justified: `calc a = b := p₁` then `_ ≤ c := p₂`. `_` stands for the right-hand term of the previous line; Lean combines the steps by transitivity.',
  },
  {
    id: 'sorry',
    term: 'sorry',
    definition:
      'Keyword that admits a goal without proof, to move on while writing. Lean accepts it with the warning "declaration uses sorry". A finished proof contains none; `#print axioms` reveals `sorryAx` if one is left.',
  },
  {
    id: 'structure',
    term: 'structure',
    definition:
      'A type made of named fields: `structure Point where x : Int y : Int`. Built with `{ x := 1, y := 2 }` or `⟨1, 2⟩`, read with `p.x`. `deriving Repr` lets `#eval` print it.',
  },
  {
    id: 'class',
    term: 'Class and instance',
    definition:
      'A class (`class`) declares operations a type can provide (like `Add` for `+`); an instance (`instance`) provides them for a given type. Lean finds the instance by itself from the type (instance resolution); "failed to synthesize" means it found none.',
  },
  {
    id: 'forall',
    term: '∀ (for all)',
    definition:
      '`∀ n : Nat, P n`: P holds for every n. A proof is a function that maps each n to a proof of P n; in tactic mode, `intro n` starts the proof. Typed \\forall.',
  },
  {
    id: 'exists',
    term: '∃ (there exists)',
    definition:
      '`∃ n : Nat, P n`: some n satisfies P. A proof is a pair `⟨witness, proof⟩`; `exists 3` or `refine ⟨3, ?_⟩` in tactic mode. To use an ∃ hypothesis: `obtain ⟨n, hn⟩ := h`. Typed \\exists.',
  },
  {
    id: 'implication',
    term: '→ (implication, function)',
    definition:
      'The same symbol is used for functions (`Nat → Nat`) and implication (`P → Q`): a proof of P → Q is a function turning a proof of P into a proof of Q. `intro hp` assumes P. Typed \\to.',
  },
  {
    id: 'iff',
    term: '↔ (equivalence)',
    definition:
      '`P ↔ Q`: P and Q are equivalent. A proof is a pair of implications `⟨P → Q, Q → P⟩`; `constructor` splits it into two goals. `rw [h]` also rewrites with an equivalence. Typed \\iff.',
  },
  {
    id: 'not',
    term: '¬ (negation), False',
    definition:
      '`¬P` is defined as `P → False`: assuming P leads to a contradiction. `False` is the statement with no proof. To prove ¬P: `intro hp` then derive `False`. Typed \\not.',
  },
  {
    id: 'list',
    term: 'List',
    definition:
      '`List α`: a finite list of elements of type α. `[]` is the empty list, `x :: xs` adds x at the head, `l₁ ++ l₂` concatenates. Proofs about lists go by induction (cases `nil` and `cons`).',
  },
  {
    id: 'option',
    term: 'Option',
    definition:
      '`Option α`: either `none` (no value) or `some a`. Used for functions that may fail (`[].head?` is `none`), instead of a "null" value. It is also a monad: `do` chains computations that may fail.',
  },
  {
    id: 'prod',
    term: 'Prod and Sigma',
    definition:
      '`α × β` (Prod): a pair `(a, b)`, read with `.1` and `.2`. `(a : α) × β a` (Sigma): a pair whose second element’s type depends on the first value. Their versions for statements are ∧ and ∃.',
  },
  {
    id: 'kernel',
    term: 'Kernel',
    definition:
      'The small part of Lean that checks every proof, last. Tactics, elaboration and automation may be wrong or complex: the kernel is simple and checks the final proof term. It is what gives the formal guarantee.',
  },
  {
    id: 'term-mode',
    term: 'Term mode and tactic mode',
    definition:
      'Two ways of writing a proof. In term mode you write the proof directly as a value (`⟨hq, hp⟩`, `fun h => …`). In tactic mode, after `by`, you give instructions that transform the goal step by step. You can switch between them (`exact` in tactics, `by` inside a term).',
  },
  {
    id: 'implicit',
    term: 'Implicit argument',
    definition:
      'An argument in braces `{α : Type}` that Lean guesses from the other arguments or the goal. In brackets `[inst : Add α]`, it is a class instance, found by resolution. `@f` makes all arguments explicit.',
  },
  {
    id: 'auto-implicit',
    term: 'autoImplicit',
    definition:
      'A Lean option, on by default: in a statement, a short unknown name (one letter, possibly with a subscript) becomes an automatic implicit argument. Handy, but a typo or a missing import then produces puzzling messages. Mathlib turns it off: `set_option autoImplicit false`.',
  },
  {
    id: 'lean3',
    term: 'Lean 3',
    definition:
      'The former, abandoned version of Lean: Mathlib was fully ported to Lean 4 (port completed in 2023). Lean 3 code is recognised by `begin … end`, `refl`, `nat`, `assume`. It does not work with Lean 4.',
  },
  {
    id: 'toolchain',
    term: 'Toolchain (lean-toolchain)',
    definition:
      'A precise Lean version (compiler, language server, lake), such as `leanprover/lean4:v4.37.0-rc2`. A project’s `lean-toolchain` file fixes it; elan installs and uses it automatically in that folder.',
  },
  {
    id: 'exact-search',
    term: 'exact? / apply? / rw?',
    definition:
      'Search tactics: `exact?` looks for a lemma that closes the goal, `apply?` for lemmas that move it forward, `rw?` for rewrites. They suggest "Try this: …"; you then replace the search with the line found, since it is slow.',
  },
  {
    id: 'mathlib-tactics',
    term: 'norm_num, ring, linarith, positivity',
    definition:
      'Mathlib tactics: `norm_num` computes with explicit numbers (and proves that a number is prime); `ring` proves commutative ring identities; `linarith` combines linear inequalities (`nlinarith` also products); `positivity` proves 0 ≤ e or 0 < e.',
  },
  {
    id: 'aesop',
    term: 'aesop',
    definition:
      'Mathlib’s general automation tactic: it searches for a proof by combining rules (logic, simp, constructors, lemmas tagged `@[aesop]`). Useful for "routine" goals.',
  },
  {
    id: 'monad',
    term: 'Monad, do, IO',
    definition:
      'A monad describes how to chain computations that have an effect: Option (may fail), IO (acts on the world), State… `do` notation writes them as a sequence of steps (`let x ← …`, `let mut`, `for`, `return`).',
  },
  {
    id: 'macro',
    term: 'Macro and metaprogramming',
    definition:
      'Lean can be extended from a Lean file. `macro` defines new syntax (a tactic, a notation) translated into existing syntax; `syntax`, `macro_rules` and `elab` go further. Mathlib’s tactics are written this way.',
  },
  {
    id: 'match',
    term: 'match (pattern matching)',
    definition:
      'Defines a value according to the shape of another: `match l with | [] => … | x :: xs => …`. A function can also be written directly by cases (`| 0 => … | n + 1 => …`). Lean checks that every case is handled.',
  },
  {
    id: 'termination',
    term: 'Termination',
    definition:
      'Lean requires every recursive function to stop, otherwise it would let you prove anything. It is automatic when each call is on part of the argument; otherwise `termination_by` gives a decreasing measure and `decreasing_by` proves it. `partial def` avoids the question, but the function can no longer be used in proofs.',
  },
];

export const learnTranslations: Record<'fr' | 'en', LearnDictionary> = { fr, en };
export const learnGlossary: Record<'fr' | 'en', GlossaryEntry[]> = {
  fr: glossaryFr,
  en: glossaryEn,
};

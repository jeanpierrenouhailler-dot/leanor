/** Texts of Proof Analytics, the visual cockpit of the explorer. */
export interface CockpitDictionary {
  views: {
    label: string;
    cockpit: string;
    maps: string;
    cockpitHint: string;
    mapsHint: string;
  };
  title: string;
  subtitle: string;
  scopes: { project: string; file: string; declaration: string };
  states: { available: string; stale: string; 'not-analysed': string; unavailable: string };
  stateHelp: { available: string; stale: string; 'not-analysed': string; unavailable: string };
  outOf: string;
  summary: {
    title: string;
    subtitle: string;
    loadProject: string;
    loadFile: string;
    loading: string;
    showItems: string;
    hideItems: string;
    noItems: string;
    more: string;
  };
  indicators: {
    files: string;
    declarations: string;
    theorems: string;
    validated: string;
    failed: string;
    reservations: string;
    unconfirmed: string;
    dependencies: string;
    'sorry-or-axioms': string;
  };
  indicatorHelp: {
    files: string;
    declarations: string;
    theorems: string;
    validated: string;
    failed: string;
    reservations: string;
    unconfirmed: string;
    dependencies: string;
    'sorry-or-axioms': string;
  };
  verdict: {
    title: string;
    labels: {
      'kernel-validated': string;
      'accepted-unconfirmed': string;
      reservations: string;
      failed: string;
      'in-progress': string;
      stale: string;
      'header-failed': string;
      'not-a-proof': string;
      unknown: string;
    };
    help: {
      'kernel-validated': string;
      'accepted-unconfirmed': string;
      reservations: string;
      failed: string;
      'in-progress': string;
      stale: string;
      'header-failed': string;
      'not-a-proof': string;
      unknown: string;
    };
    errors: string;
    warnings: string;
    axioms: string;
    axiomsUnknown: string;
    nonStandard: string;
    showInMap: string;
  };
  pipeline: {
    title: string;
    subtitle: string;
    final: string;
    dependencies: string;
    dependenciesHelp: string;
    states: {
      waiting: string;
      running: string;
      confirmed: string;
      failed: string;
      interrupted: string;
      'not-applicable': string;
      'not-observable': string;
      incomplete: string;
    };
    stateHelp: {
      waiting: string;
      running: string;
      confirmed: string;
      failed: string;
      interrupted: string;
      'not-applicable': string;
      'not-observable': string;
      incomplete: string;
    };
    dependencyReasons: {
      'dependencies-analysed': string;
      'dependencies-truncated': string;
      'dependencies-running': string;
      'dependencies-not-run': string;
      'dependencies-failed': string;
      'dependencies-cancelled': string;
      'dependencies-unavailable': string;
      'dependencies-stale': string;
    };
    focus: string;
    blocked: string;
    errorsUnlocated: string;
    settled: string;
    live: string;
    choose: string;
    messages: string;
    noMessages: string;
    constant: string;
    analyse: string;
    cancel: string;
    showInCode: string;
  };
  goals: {
    title: string;
    subtitle: string;
    chart: string;
    axisSteps: string;
    axisGoals: string;
    before: string;
    after: string;
    branching: string;
    trend: string;
    unobserved: string;
    nested: string;
    gaps: {
      'no-flow': string;
      'term-proof': string;
      'goals-unavailable': string;
      'no-steps': string;
    };
    noHistory: string;
    lifecycleTitle: string;
    initial: string;
    created: string;
    peak: string;
    branchings: string;
    point: string;
    line: string;
    showInMap: string;
    openInWorkbench: string;
    tableCaption: string;
  };
  tactics: {
    title: string;
    subtitle: string;
    total: string;
    byKeyword: string;
    byOutcome: string;
    byEffect: string;
    outcomes: {
      succeeded: string;
      failed: string;
      admitted: string;
      warning: string;
      unverified: string;
    };
    none: string;
    showSteps: string;
  };
  dependencies: {
    title: string;
    subtitle: string;
    notAnalysed: string;
    chart: string;
    direct: string;
    transitive: string;
    transitiveNote: string;
    local: string;
    withSorry: string;
    sorryUnknown: string;
    shown: string;
    thisFile: string;
    axioms: string;
    noAxioms: string;
    standard: string;
    nonStandard: string;
    byModule: string;
    byKind: string;
    open: string;
    showInMap: string;
    showInCode: string;
    none: string;
    legendStatement: string;
    legendProof: string;
    legendSorry: string;
  };
  timeline: {
    title: string;
    subtitle: string;
    chart: string;
    observed: string;
    reconstructed: string;
    undated: string;
    empty: string;
    version: string;
    kinds: {
      'sync-started': string;
      elaborating: string;
      'flow-received': string;
      'analysis-started': string;
      'analysis-finished': string;
      'analysis-cancelled': string;
      'analysis-failed': string;
      'error-reported': string;
      'kernel-answered': string;
      'text-changed': string;
    };
    show: string;
  };
  scopeSwitch: { label: string; declaration: string; project: string };
  history: {
    earlierSession: string;
    thisSession: string;
    kept: string;
    clear: string;
    cleared: string;
    details: {
      dependencies: string;
      complete: string;
      'in-progress': string;
      failed: string;
      confirmed: string;
    };
  };
  project: {
    title: string;
    subtitle: string;
    noMap: string;
    loadMap: string;
    loadingMap: string;
    staleMap: string;
    figures: {
      files: string;
      imports: string;
      headerErrors: string;
      missingModules: string;
      analysed: string;
      hidden: string;
    };
    declarations: {
      title: string;
      subtitle: string;
      empty: string;
      older: string;
      buckets: {
        validated: string;
        warning: string;
        error: string;
        'in-progress': string;
        unverified: string;
      };
      chart: string;
    };
    layers: { title: string; subtitle: string; level: string; chart: string; empty: string };
    table: {
      title: string;
      subtitle: string;
      file: string;
      header: string;
      imports: string;
      importedBy: string;
      declarations: string;
      observed: string;
      open: string;
      headerStates: {
        ok: string;
        'header-error': string;
        'missing-imports': string;
        unreadable: string;
      };
      freshness: { current: string; stale: string; earlier: string; never: string };
      libraries: string;
    };
    followed: {
      title: string;
      subtitle: string;
      empty: string;
      events: string;
      analyses: string;
      sessions: string;
      open: string;
    };
    forget: string;
    forgotten: string;
  };
  exportMenu: {
    title: string;
    json: string;
    jsonHelp: string;
    markdown: string;
    markdownHelp: string;
    privacy: string;
    done: string;
    failed: string;
  };
  report: {
    title: string;
    projectTitle: string;
    exportedAt: string;
    source: string;
    lean: string;
    project: string;
    file: string;
    declaration: string;
    version: string;
    verdict: string;
    pipeline: string;
    goals: string;
    tactics: string;
    dependencies: string;
    chronology: string;
    summary: string;
    files: string;
    followed: string;
    none: string;
    earlier: string;
    notObserved: string;
  };
  noTarget: string;
  noTargetHint: string;
}

const fr: CockpitDictionary = {
  views: {
    label: 'Présentation',
    cockpit: 'Cockpit',
    maps: 'Cartes détaillées',
    cockpitHint: 'Vue graphique : verdict, étapes, objectifs, dépendances et chronologie.',
    mapsHint: 'Cartes du projet, du fichier et de la déclaration, élément par élément.',
  },
  title: 'Proof Analytics',
  subtitle:
    'Ce que Lean a fait pour la déclaration choisie, en graphiques. Chaque figure vient d’une réponse de Lean et mène à ses éléments.',
  scopes: { project: 'Projet', file: 'Fichier', declaration: 'Déclaration' },
  states: {
    available: 'à jour',
    stale: 'ancienne version',
    'not-analysed': 'non analysé',
    unavailable: 'donnée indisponible',
  },
  stateHelp: {
    available: 'Compté sur la réponse de Lean pour le texte actuel.',
    stale: 'Compté sur une réponse de Lean pour une version précédente du texte.',
    'not-analysed': 'La carte qui contient ce chiffre n’a pas encore été demandée.',
    unavailable: 'Aucune carte de l’application ne contient ce chiffre pour l’instant.',
  },
  outOf: 'sur {total}',
  summary: {
    title: 'Vue synthétique',
    subtitle:
      'Chaque chiffre a son périmètre : le projet, le fichier ouvert ou la déclaration choisie. Ils ne s’additionnent pas.',
    loadProject: 'Lire le projet',
    loadFile: 'Analyser le fichier',
    loading: 'Analyse en cours…',
    showItems: 'Voir la liste',
    hideItems: 'Masquer la liste',
    noItems: 'Aucun élément.',
    more: '… et {count} autre|… et {count} autre|… et {count} autres',
  },
  indicators: {
    files: 'Fichiers Lean',
    declarations: 'Déclarations',
    theorems: 'Théorèmes',
    validated: 'Acceptés par Lean',
    failed: 'En erreur',
    reservations: 'Avec réserves',
    unconfirmed: 'Non confirmés',
    dependencies: 'Dépendances',
    'sorry-or-axioms': '« sorry » ou axiomes',
  },
  indicatorHelp: {
    files: 'Fichiers Lean du projet lus pour la carte du projet.',
    declarations: 'Déclarations du fichier ouvert, d’après le plan que Lean donne du fichier.',
    theorems: '« theorem », « lemma » et « example » du plan du fichier.',
    validated:
      'Théorèmes de la carte du fichier sans erreur, que Lean a enregistrés sans « sorry » ni axiome supplémentaire.',
    failed: 'Théorèmes de la carte du fichier où Lean ou son noyau signale une erreur.',
    reservations: 'Théorèmes de la carte du fichier qui reposent sur « sorry » ou sur un axiome.',
    unconfirmed: 'Théorèmes de la carte du fichier dont Lean n’a pas pu confirmer la vérification.',
    dependencies: 'Constantes que Lean dit utilisées par la déclaration choisie.',
    'sorry-or-axioms':
      'Déclarations de la carte du fichier qui utilisent « sorry » ou un axiome non standard.',
  },
  verdict: {
    title: 'Verdict',
    labels: {
      'kernel-validated': 'Validé par le noyau',
      'accepted-unconfirmed': 'Accepté, noyau non confirmé',
      reservations: 'Accepté avec réserves',
      failed: 'Erreur',
      'in-progress': 'Vérification en cours',
      stale: 'Texte modifié',
      'header-failed': 'Fichier non traité',
      'not-a-proof': 'Pas une preuve',
      unknown: 'Pas encore observé',
    },
    help: {
      'kernel-validated':
        'Lean n’a signalé aucune erreur et son noyau a revérifié le terme de la preuve.',
      'accepted-unconfirmed':
        'Lean n’a signalé aucune erreur, mais le noyau n’a pas encore répondu. Lancez l’analyse pour le savoir.',
      reservations:
        'Lean accepte la déclaration, mais elle repose sur « sorry » ou sur un axiome : ce n’est pas une preuve complète.',
      failed: 'Lean ou son noyau signale une erreur. Les étapes en rouge montrent où.',
      'in-progress': 'Lean vérifie encore le fichier. Le verdict viendra à la fin.',
      stale:
        'Le texte a changé depuis la réponse de Lean. Rien n’est confirmé pour la nouvelle version.',
      'header-failed':
        'Lean n’a pas pu lire l’en-tête du fichier ou charger un import. Il n’a traité aucune déclaration.',
      'not-a-proof': 'C’est une définition, pas un énoncé à prouver.',
      unknown: 'Lean n’a encore rien répondu pour cette déclaration.',
    },
    errors: '{count} erreur|{count} erreur|{count} erreurs',
    warnings: '{count} avertissement|{count} avertissement|{count} avertissements',
    axioms: 'Axiomes atteints',
    axiomsUnknown: 'Axiomes : après l’analyse',
    nonStandard: 'non standard',
    showInMap: 'Voir le verdict dans la carte',
  },
  pipeline: {
    title: 'Pipeline de validation',
    subtitle:
      'Les étapes que Lean franchit pour cette déclaration, dans un ordre simplifié. Seul le noyau garantit la preuve.',
    final: 'Validation finale',
    dependencies: 'Dépendances',
    dependenciesHelp:
      'L’analyse demande à Lean les constantes utilisées, le terme et la réponse du noyau.',
    states: {
      waiting: 'en attente',
      running: 'en cours',
      confirmed: 'confirmée',
      failed: 'échec',
      interrupted: 'interrompue',
      'not-applicable': 'non applicable',
      'not-observable': 'non observable',
      incomplete: 'résultat incomplet',
    },
    stateHelp: {
      waiting: 'Lean n’a pas encore été interrogé sur cette étape.',
      running: 'Lean y travaille en ce moment.',
      confirmed: 'Lean a répondu, sans erreur.',
      failed: 'Lean a signalé une erreur à cette étape.',
      interrupted: 'L’analyse a été arrêtée ou a échoué avant de répondre.',
      'not-applicable': 'Cette étape ne s’applique pas, ou Lean s’est arrêté avant.',
      'not-observable': 'Les réponses de Lean ne permettent pas de le savoir.',
      incomplete: 'Lean a répondu, mais le résultat ne fait pas une preuve complète.',
    },
    dependencyReasons: {
      'dependencies-analysed': 'Lean a donné toutes les constantes utilisées.',
      'dependencies-truncated': 'Lean en a trouvé plus que la carte n’en montre.',
      'dependencies-running': 'L’analyse est en cours.',
      'dependencies-not-run': 'L’analyse n’a pas été lancée pour cette version.',
      'dependencies-failed': 'L’analyse a échoué avant de répondre.',
      'dependencies-cancelled': 'L’analyse a été arrêtée avant de répondre.',
      'dependencies-unavailable': 'Lean ne tient pas de version à jour de ce texte.',
      'dependencies-stale': 'Le texte a changé depuis l’analyse.',
    },
    focus: 'Le traitement en est à : {stage} ({state}).',
    blocked: 'Bloqué à : {stage} ({state}).',
    errorsUnlocated:
      'Lean signale une erreur sans dire de quelle étape elle vient : « Analyser les dépendances » permet de le savoir.',
    settled: 'Toutes les étapes ont une réponse de Lean.',
    live: 'Lean travaille : la vue suit ses réponses au fur et à mesure.',
    choose: 'Choisissez une étape pour voir l’explication et les messages de Lean.',
    messages: 'Messages de Lean',
    noMessages: 'Lean n’a publié aucun message pour cette étape.',
    constant: 'Constante refusée : {name}',
    analyse: 'Analyser les dépendances',
    cancel: 'Arrêter',
    showInCode: 'Voir dans le code',
  },
  goals: {
    title: 'Évolution des objectifs',
    subtitle:
      'Objectifs ouverts que Lean rapporte juste avant et juste après chaque tactique, dans l’ordre du texte.',
    chart: 'Objectifs ouverts avant et après chaque tactique',
    axisSteps: 'Tactiques, dans l’ordre du texte',
    axisGoals: 'Objectifs',
    before: 'avant',
    after: 'après',
    branching: 'la preuve se divise',
    trend: 'objectifs restant après chaque tactique',
    unobserved: 'non observé',
    nested: 'imbriquée',
    gaps: {
      'no-flow': 'Lean n’a encore rien répondu pour cette déclaration.',
      'term-proof':
        'Preuve par terme : sans tactiques, Lean ne rapporte pas d’objectifs intermédiaires.',
      'goals-unavailable': 'Lean n’a pas rapporté les objectifs de cette preuve.',
      'no-steps': 'Aucune tactique observée dans cette déclaration.',
    },
    noHistory:
      'Lean ne garde pas d’historique horodaté de l’exécution : la courbe suit le texte, pas l’horloge.',
    lifecycleTitle: 'Devenir des objectifs',
    initial: '{count} objectif initial|{count} objectif initial|{count} objectifs initiaux',
    created: '{count} créé en route|{count} créé en route|{count} créés en route',
    peak: 'au plus {count} ouvert|au plus {count} ouvert|au plus {count} ouverts',
    branchings: '{count} division|{count} division|{count} divisions',
    point: '{tactic}, ligne {line} : {before} → {after}',
    line: 'ligne {line}',
    showInMap: 'Voir dans la carte',
    openInWorkbench: 'Ouvrir dans l’atelier (arbre et chronologie de preuve)',
    tableCaption: 'Objectifs avant et après chaque tactique',
  },
  tactics: {
    title: 'Répartition des tactiques',
    subtitle:
      'Ce que Lean dit de chaque tactique. Ce sont des comptes : ils ne mesurent pas la difficulté mathématique.',
    total: '{count} tactique|{count} tactique|{count} tactiques',
    byKeyword: 'Par tactique',
    byOutcome: 'Par résultat',
    byEffect: 'Par effet sur les objectifs',
    outcomes: {
      succeeded: 'réussie',
      failed: 'échouée',
      admitted: 'admise (sorry)',
      warning: 'avertissement',
      unverified: 'non observée',
    },
    none: 'Aucune tactique à compter.',
    showSteps: 'Voir dans la carte',
  },
  dependencies: {
    title: 'Cartographie des dépendances',
    subtitle:
      'Les constantes que le terme de la déclaration nomme directement, groupées par module. Choisissez-en une pour l’ouvrir.',
    notAnalysed:
      'Lean ne donne les dépendances qu’à la demande. Lancez l’analyse pour les voir ici.',
    chart: 'Dépendances directes autour de la déclaration',
    direct: 'directes',
    transitive: 'Transitif',
    transitiveNote:
      'Lean ne donne pas la liste des dépendances transitives, seulement les axiomes atteints et la présence de « sorry ».',
    local: 'du fichier',
    withSorry: 'reposent sur « sorry »',
    sorryUnknown: '« sorry » non déterminé',
    shown: '{shown} affichée(s) sur {total}',
    thisFile: 'Ce fichier',
    axioms: 'Axiomes atteints',
    noAxioms: 'Aucun axiome.',
    standard: 'standard',
    nonStandard: 'non standard',
    byModule: 'Par module',
    byKind: 'Par nature',
    open: 'Ouvrir cette déclaration',
    showInMap: 'Voir dans la carte',
    showInCode: 'Voir dans le code',
    none: 'La déclaration n’utilise aucune constante.',
    legendStatement: 'dans l’énoncé',
    legendProof: 'dans la preuve',
    legendSorry: 'repose sur « sorry »',
  },
  timeline: {
    title: 'Chronologie',
    subtitle:
      'Les événements que l’application a vus, et ceux qu’elle lit dans la réponse finale de Lean, marqués à part.',
    chart: 'Événements de l’analyse dans le temps',
    observed: 'observé',
    reconstructed: 'reconstruit depuis la réponse finale',
    undated: 'non daté',
    empty: 'Aucun événement pour l’instant.',
    version: 'version {version}',
    kinds: {
      'sync-started': 'Texte envoyé à Lean',
      elaborating: 'Lean vérifie le fichier',
      'flow-received': 'Réponse de Lean reçue',
      'analysis-started': 'Analyse lancée',
      'analysis-finished': 'Analyse terminée',
      'analysis-cancelled': 'Analyse arrêtée',
      'analysis-failed': 'Analyse en échec',
      'error-reported': 'Erreur signalée',
      'kernel-answered': 'Réponse du noyau',
      'text-changed': 'Texte modifié',
    },
    show: 'Voir l’élément',
  },
  scopeSwitch: {
    label: 'Portée du cockpit',
    declaration: 'Cette déclaration',
    project: 'Tout le projet',
  },
  history: {
    earlierSession: 'Session précédente — {date}',
    thisSession: 'Cette session',
    kept: 'Les événements observés sont conservés sur cet ordinateur d’une session à l’autre. Ceux d’une session précédente décrivent un texte de ce moment-là, peut-être différent.',
    clear: 'Effacer l’historique de cette déclaration',
    cleared: 'Historique effacé.',
    details: {
      dependencies: 'avec l’analyse des dépendances',
      complete: 'élaboration terminée',
      'in-progress': 'élaboration en cours',
      failed: 'élaboration en échec',
      confirmed: 'terme confirmé par le noyau',
    },
  },
  project: {
    title: 'Cockpit du projet',
    subtitle:
      'Le projet vu dans son ensemble, à partir des seules réponses de Lean : fichiers et imports lus dans les en-têtes, et déclarations des fichiers dont la carte a été lue. Un fichier jamais analysé n’est compté ni juste ni faux.',
    noMap: 'La carte du projet n’est pas encore lue.',
    loadMap: 'Lire la carte du projet',
    loadingMap: 'Lecture de la carte…',
    staleMap: 'Carte lue pour un état antérieur du projet : relisez-la.',
    figures: {
      files: 'Fichiers Lean',
      imports: 'Imports entre fichiers',
      headerErrors: 'En-têtes en erreur',
      missingModules: 'Modules introuvables',
      analysed: 'Fichiers analysés dans cette session',
      hidden:
        '{count} fichier non montré par la carte|{count} fichier non montré par la carte|{count} fichiers non montrés par la carte',
    },
    declarations: {
      title: 'Déclarations des fichiers analysés',
      subtitle:
        'Seuls les fichiers dont la carte a été lue dans cette session, pour le texte que Lean tient, sont comptés ici.',
      empty:
        'Aucun fichier analysé dans cette session. Ouvrez un fichier, puis « Analyser le fichier » dans la vue synthétique de la déclaration.',
      older:
        '{count} autre fichier n’a qu’une observation plus ancienne, montrée dans le tableau et non comptée ici.|{count} autre fichier n’a qu’une observation plus ancienne, montrée dans le tableau et non comptée ici.|{count} autres fichiers n’ont qu’une observation plus ancienne, montrées dans le tableau et non comptées ici.',
      buckets: {
        validated: 'acceptées par Lean',
        warning: 'avec réserves',
        error: 'en erreur',
        'in-progress': 'en cours',
        unverified: 'non confirmées',
      },
      chart: 'Répartition des déclarations par réponse de Lean',
    },
    layers: {
      title: 'Profondeur des imports',
      subtitle:
        'Nombre de fichiers selon la plus longue chaîne d’imports du projet sous eux (0 : n’importe aucun fichier du projet).',
      level: 'niveau {level}',
      chart: 'Fichiers par niveau d’import',
      empty: 'Lisez la carte du projet pour voir sa structure.',
    },
    table: {
      title: 'Fichiers',
      subtitle:
        'Chaque fichier, son en-tête tel que Lean l’a lu, ses imports et ce que l’on sait de ses déclarations.',
      file: 'Fichier',
      header: 'En-tête',
      imports: 'Importe',
      importedBy: 'Importé par',
      declarations: 'Déclarations',
      observed: 'Observé',
      open: 'Ouvrir',
      headerStates: {
        ok: 'lu',
        'header-error': 'en erreur',
        'missing-imports': 'module introuvable',
        unreadable: 'illisible',
      },
      freshness: {
        current: 'cette session',
        stale: 'cette session, texte modifié depuis',
        earlier: 'session précédente, le {date}',
        never: 'jamais analysé',
      },
      libraries: 'Bibliothèques : {names}',
    },
    followed: {
      title: 'Déclarations suivies',
      subtitle:
        'Les déclarations dont l’application garde une chronologie, la plus récente d’abord.',
      empty: 'Aucune déclaration suivie pour l’instant.',
      events: '{count} événement|{count} événement|{count} événements',
      analyses: '{count} analyse|{count} analyse|{count} analyses',
      sessions: '{count} session|{count} session|{count} sessions',
      open: 'Ouvrir son cockpit',
    },
    forget: 'Oublier les observations gardées',
    forgotten: 'Observations oubliées pour ce projet.',
  },
  exportMenu: {
    title: 'Exporter',
    json: 'JSON',
    jsonHelp: 'Toutes les données du cockpit, lisibles par un programme.',
    markdown: 'Markdown',
    markdownHelp: 'Un rapport lisible, à joindre à un document ou à un message.',
    privacy: 'Le fichier est enregistré sur cet ordinateur ; rien n’est envoyé.',
    done: 'Enregistré : {name}',
    failed: 'L’export a échoué.',
  },
  report: {
    title: 'Cockpit de preuve — {name}',
    projectTitle: 'Cockpit du projet — {name}',
    exportedAt: 'Exporté le',
    source:
      'Construit uniquement à partir des réponses de Lean ; un élément non observé est indiqué comme tel.',
    lean: 'Lean',
    project: 'Projet',
    file: 'Fichier',
    declaration: 'Déclaration',
    version: 'Version du texte',
    verdict: 'Verdict',
    pipeline: 'Pipeline de validation',
    goals: 'Évolution des objectifs',
    tactics: 'Tactiques',
    dependencies: 'Dépendances directes',
    chronology: 'Chronologie',
    summary: 'Vue synthétique',
    files: 'Fichiers',
    followed: 'Déclarations suivies',
    none: 'aucun',
    earlier: 'session précédente',
    notObserved: 'non observé',
  },
  noTarget: 'Aucune déclaration choisie',
  noTargetHint: 'Choisissez un fichier et une déclaration pour voir son cockpit.',
};

const en: CockpitDictionary = {
  views: {
    label: 'View',
    cockpit: 'Cockpit',
    maps: 'Detailed maps',
    cockpitHint: 'Graphical view: verdict, stages, goals, dependencies and chronology.',
    mapsHint: 'Maps of the project, the file and the declaration, element by element.',
  },
  title: 'Proof Analytics',
  subtitle:
    'What Lean did for the chosen declaration, in charts. Every figure comes from an answer of Lean and leads to its elements.',
  scopes: { project: 'Project', file: 'File', declaration: 'Declaration' },
  states: {
    available: 'current',
    stale: 'earlier version',
    'not-analysed': 'not analysed',
    unavailable: 'data unavailable',
  },
  stateHelp: {
    available: 'Counted on Lean’s answer for the current text.',
    stale: 'Counted on Lean’s answer for an earlier version of the text.',
    'not-analysed': 'The map holding this figure has not been asked for yet.',
    unavailable: 'No map of the application holds this figure for now.',
  },
  outOf: 'out of {total}',
  summary: {
    title: 'Overview',
    subtitle:
      'Each figure has its own scope: the project, the open file or the chosen declaration. They do not add up.',
    loadProject: 'Read the project',
    loadFile: 'Analyse the file',
    loading: 'Analysing…',
    showItems: 'Show the list',
    hideItems: 'Hide the list',
    noItems: 'No element.',
    more: '… and {count} more',
  },
  indicators: {
    files: 'Lean files',
    declarations: 'Declarations',
    theorems: 'Theorems',
    validated: 'Accepted by Lean',
    failed: 'With errors',
    reservations: 'With reservations',
    unconfirmed: 'Not confirmed',
    dependencies: 'Dependencies',
    'sorry-or-axioms': '“sorry” or axioms',
  },
  indicatorHelp: {
    files: 'Lean files of the project read for the project map.',
    declarations: 'Declarations of the open file, from the outline Lean gives of the file.',
    theorems: '“theorem”, “lemma” and “example” of the file’s outline.',
    validated:
      'Theorems of the file map without errors, recorded by Lean without “sorry” or extra axioms.',
    failed: 'Theorems of the file map where Lean or its kernel reports an error.',
    reservations: 'Theorems of the file map that rely on “sorry” or on an axiom.',
    unconfirmed: 'Theorems of the file map whose check Lean could not confirm.',
    dependencies: 'Constants Lean reports as used by the chosen declaration.',
    'sorry-or-axioms': 'Declarations of the file map that use “sorry” or a non-standard axiom.',
  },
  verdict: {
    title: 'Verdict',
    labels: {
      'kernel-validated': 'Validated by the kernel',
      'accepted-unconfirmed': 'Accepted, kernel not confirmed',
      reservations: 'Accepted with reservations',
      failed: 'Error',
      'in-progress': 'Being checked',
      stale: 'Text changed',
      'header-failed': 'File not processed',
      'not-a-proof': 'Not a proof',
      unknown: 'Not observed yet',
    },
    help: {
      'kernel-validated': 'Lean reported no error and its kernel checked the proof term again.',
      'accepted-unconfirmed':
        'Lean reported no error, but the kernel has not answered yet. Run the analysis to know.',
      reservations:
        'Lean accepts the declaration, but it relies on “sorry” or on an axiom: it is not a complete proof.',
      failed: 'Lean or its kernel reports an error. The red stages show where.',
      'in-progress': 'Lean is still checking the file. The verdict comes at the end.',
      stale: 'The text changed since Lean answered. Nothing is confirmed for the new version.',
      'header-failed':
        'Lean could not read the file header or load an import. It processed no declaration.',
      'not-a-proof': 'This is a definition, not a statement to prove.',
      unknown: 'Lean has not answered anything for this declaration yet.',
    },
    errors: '{count} error|{count} errors',
    warnings: '{count} warning|{count} warnings',
    axioms: 'Axioms reached',
    axiomsUnknown: 'Axioms: after the analysis',
    nonStandard: 'non-standard',
    showInMap: 'Show the verdict in the map',
  },
  pipeline: {
    title: 'Validation pipeline',
    subtitle:
      'The stages Lean goes through for this declaration, in a simplified order. Only the kernel guarantees the proof.',
    final: 'Final validation',
    dependencies: 'Dependencies',
    dependenciesHelp:
      'The analysis asks Lean for the constants used, the term and the kernel’s answer.',
    states: {
      waiting: 'waiting',
      running: 'running',
      confirmed: 'confirmed',
      failed: 'failed',
      interrupted: 'interrupted',
      'not-applicable': 'not applicable',
      'not-observable': 'not observable',
      incomplete: 'incomplete result',
    },
    stateHelp: {
      waiting: 'Lean has not been asked about this stage yet.',
      running: 'Lean is working on it right now.',
      confirmed: 'Lean answered, without error.',
      failed: 'Lean reported an error at this stage.',
      interrupted: 'The analysis was stopped or failed before answering.',
      'not-applicable': 'This stage does not apply, or Lean stopped before it.',
      'not-observable': 'Lean’s answers do not tell.',
      incomplete: 'Lean answered, but the result is not a complete proof.',
    },
    dependencyReasons: {
      'dependencies-analysed': 'Lean gave every constant used.',
      'dependencies-truncated': 'Lean found more than the map shows.',
      'dependencies-running': 'The analysis is running.',
      'dependencies-not-run': 'The analysis was not run for this version.',
      'dependencies-failed': 'The analysis failed before answering.',
      'dependencies-cancelled': 'The analysis was stopped before answering.',
      'dependencies-unavailable': 'Lean holds no current version of this text.',
      'dependencies-stale': 'The text changed since the analysis.',
    },
    focus: 'Processing stands at: {stage} ({state}).',
    blocked: 'Blocked at: {stage} ({state}).',
    errorsUnlocated:
      'Lean reports an error without telling which stage it comes from: “Analyse the dependencies” tells.',
    settled: 'Every stage has an answer from Lean.',
    live: 'Lean is working: the view follows its answers as they come.',
    choose: 'Choose a stage to see the explanation and Lean’s messages.',
    messages: 'Messages from Lean',
    noMessages: 'Lean published no message for this stage.',
    constant: 'Refused constant: {name}',
    analyse: 'Analyse the dependencies',
    cancel: 'Stop',
    showInCode: 'Show in the code',
  },
  goals: {
    title: 'Goal evolution',
    subtitle:
      'Open goals Lean reports just before and just after each tactic, in the order of the text.',
    chart: 'Open goals before and after each tactic',
    axisSteps: 'Tactics, in the order of the text',
    axisGoals: 'Goals',
    before: 'before',
    after: 'after',
    branching: 'the proof splits',
    trend: 'goals left after each tactic',
    unobserved: 'not observed',
    nested: 'nested',
    gaps: {
      'no-flow': 'Lean has not answered anything for this declaration yet.',
      'term-proof': 'Term proof: without tactics, Lean reports no intermediate goals.',
      'goals-unavailable': 'Lean did not report the goals of this proof.',
      'no-steps': 'No tactic observed in this declaration.',
    },
    noHistory:
      'Lean keeps no timestamped history of the run: the chart follows the text, not the clock.',
    lifecycleTitle: 'What became of the goals',
    initial: '{count} initial goal|{count} initial goals',
    created: '{count} created on the way|{count} created on the way',
    peak: 'at most {count} open|at most {count} open',
    branchings: '{count} split|{count} splits',
    point: '{tactic}, line {line}: {before} → {after}',
    line: 'line {line}',
    showInMap: 'Show in the map',
    openInWorkbench: 'Open in the workbench (proof tree and timeline)',
    tableCaption: 'Goals before and after each tactic',
  },
  tactics: {
    title: 'Tactic breakdown',
    subtitle:
      'What Lean says of each tactic. These are counts: they do not measure mathematical difficulty.',
    total: '{count} tactic|{count} tactics',
    byKeyword: 'By tactic',
    byOutcome: 'By result',
    byEffect: 'By effect on the goals',
    outcomes: {
      succeeded: 'succeeded',
      failed: 'failed',
      admitted: 'admitted (sorry)',
      warning: 'warning',
      unverified: 'not observed',
    },
    none: 'No tactic to count.',
    showSteps: 'Show in the map',
  },
  dependencies: {
    title: 'Dependency map',
    subtitle:
      'The constants the declaration’s term names directly, grouped by module. Choose one to open it.',
    notAnalysed: 'Lean gives the dependencies on demand only. Run the analysis to see them here.',
    chart: 'Direct dependencies around the declaration',
    direct: 'direct',
    transitive: 'Transitive',
    transitiveNote:
      'Lean does not give the list of transitive dependencies, only the axioms reached and whether “sorry” is.',
    local: 'from this file',
    withSorry: 'rely on “sorry”',
    sorryUnknown: '“sorry” not determined',
    shown: '{shown} shown out of {total}',
    thisFile: 'This file',
    axioms: 'Axioms reached',
    noAxioms: 'No axiom.',
    standard: 'standard',
    nonStandard: 'non-standard',
    byModule: 'By module',
    byKind: 'By kind',
    open: 'Open this declaration',
    showInMap: 'Show in the map',
    showInCode: 'Show in the code',
    none: 'The declaration uses no constant.',
    legendStatement: 'in the statement',
    legendProof: 'in the proof',
    legendSorry: 'relies on “sorry”',
  },
  timeline: {
    title: 'Chronology',
    subtitle:
      'The events the application saw, and those it reads in Lean’s final answer, marked apart.',
    chart: 'Events of the analysis over time',
    observed: 'observed',
    reconstructed: 'reconstructed from the final answer',
    undated: 'undated',
    empty: 'No event yet.',
    version: 'version {version}',
    kinds: {
      'sync-started': 'Text sent to Lean',
      elaborating: 'Lean checks the file',
      'flow-received': 'Answer of Lean received',
      'analysis-started': 'Analysis started',
      'analysis-finished': 'Analysis finished',
      'analysis-cancelled': 'Analysis stopped',
      'analysis-failed': 'Analysis failed',
      'error-reported': 'Error reported',
      'kernel-answered': 'Kernel answered',
      'text-changed': 'Text changed',
    },
    show: 'Show the element',
  },
  scopeSwitch: {
    label: 'Cockpit scope',
    declaration: 'This declaration',
    project: 'Whole project',
  },
  history: {
    earlierSession: 'Earlier session — {date}',
    thisSession: 'This session',
    kept: 'Observed events are kept on this computer from one session to the next. Those of an earlier session describe a text of that time, perhaps a different one.',
    clear: 'Clear the history of this declaration',
    cleared: 'History cleared.',
    details: {
      dependencies: 'with the dependency analysis',
      complete: 'elaboration finished',
      'in-progress': 'elaboration in progress',
      failed: 'elaboration failed',
      confirmed: 'term confirmed by the kernel',
    },
  },
  project: {
    title: 'Project cockpit',
    subtitle:
      'The project seen as a whole, from Lean’s answers only: files and imports read in the headers, and the declarations of the files whose map was read. A file never analysed is counted neither right nor wrong.',
    noMap: 'The project map has not been read yet.',
    loadMap: 'Read the project map',
    loadingMap: 'Reading the map…',
    staleMap: 'Map read for an earlier state of the project: read it again.',
    figures: {
      files: 'Lean files',
      imports: 'Imports between files',
      headerErrors: 'Headers in error',
      missingModules: 'Modules not found',
      analysed: 'Files analysed in this session',
      hidden: '{count} file not shown by the map|{count} files not shown by the map',
    },
    declarations: {
      title: 'Declarations of the analysed files',
      subtitle:
        'Only the files whose map was read in this session, for the text Lean holds, are counted here.',
      empty:
        'No file analysed in this session. Open a file, then “Analyse the file” in the summary of the declaration.',
      older:
        '{count} other file only has an older observation, shown in the table and not counted here.|{count} other files only have an older observation, shown in the table and not counted here.',
      buckets: {
        validated: 'accepted by Lean',
        warning: 'with reservations',
        error: 'in error',
        'in-progress': 'in progress',
        unverified: 'not confirmed',
      },
      chart: 'Declarations by Lean’s answer',
    },
    layers: {
      title: 'Import depth',
      subtitle:
        'Number of files by the longest chain of project imports below them (0: imports no file of the project).',
      level: 'level {level}',
      chart: 'Files by import level',
      empty: 'Read the project map to see its structure.',
    },
    table: {
      title: 'Files',
      subtitle:
        'Each file, its header as Lean read it, its imports and what is known of its declarations.',
      file: 'File',
      header: 'Header',
      imports: 'Imports',
      importedBy: 'Imported by',
      declarations: 'Declarations',
      observed: 'Observed',
      open: 'Open',
      headerStates: {
        ok: 'read',
        'header-error': 'in error',
        'missing-imports': 'module not found',
        unreadable: 'unreadable',
      },
      freshness: {
        current: 'this session',
        stale: 'this session, text changed since',
        earlier: 'earlier session, on {date}',
        never: 'never analysed',
      },
      libraries: 'Libraries: {names}',
    },
    followed: {
      title: 'Followed declarations',
      subtitle: 'The declarations the application keeps a chronology of, most recent first.',
      empty: 'No followed declaration yet.',
      events: '{count} event|{count} events',
      analyses: '{count} analysis|{count} analyses',
      sessions: '{count} session|{count} sessions',
      open: 'Open its cockpit',
    },
    forget: 'Forget the kept observations',
    forgotten: 'Observations forgotten for this project.',
  },
  exportMenu: {
    title: 'Export',
    json: 'JSON',
    jsonHelp: 'All the data of the cockpit, readable by a program.',
    markdown: 'Markdown',
    markdownHelp: 'A readable report, to attach to a document or a message.',
    privacy: 'The file is saved on this computer; nothing is sent.',
    done: 'Saved: {name}',
    failed: 'The export failed.',
  },
  report: {
    title: 'Proof cockpit — {name}',
    projectTitle: 'Project cockpit — {name}',
    exportedAt: 'Exported on',
    source: 'Built only from Lean’s answers; an element that was not observed is marked as such.',
    lean: 'Lean',
    project: 'Project',
    file: 'File',
    declaration: 'Declaration',
    version: 'Text version',
    verdict: 'Verdict',
    pipeline: 'Validation pipeline',
    goals: 'Goal evolution',
    tactics: 'Tactics',
    dependencies: 'Direct dependencies',
    chronology: 'Chronology',
    summary: 'Summary',
    files: 'Files',
    followed: 'Followed declarations',
    none: 'none',
    earlier: 'earlier session',
    notObserved: 'not observed',
  },
  noTarget: 'No declaration chosen',
  noTargetHint: 'Choose a file and a declaration to see its cockpit.',
};

export const cockpitTranslations: Record<'fr' | 'en', CockpitDictionary> = { fr, en };

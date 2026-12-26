/** Texts of the Validation Explorer (Validation Flow Map). */
export interface FlowDictionary {
  title: string;
  subtitle: string;
  tip: string;
  file: string;
  element: string;
  chooseFile: string;
  chooseElement: string;
  provableGroup: string;
  otherGroup: string;
  refresh: string;
  noProject: string;
  noProjectHint: string;
  noSession: string;
  noSessionHint: string;
  noDeclarations: string;
  noDeclarationsHint: string;
  notAProofTitle: string;
  notAProofBody: string;
  termProofTitle: string;
  termProofBody: string;
  staleBanner: string;
  bridgeLost: string;
  sync: {
    'no-bridge': string;
    'no-session': string;
    'no-target': string;
    unsynced: string;
    syncing: string;
    loading: string;
    elaborating: string;
    ready: string;
    'file-missing': string;
    'declaration-missing': string;
    'header-failed': string;
    error: string;
  };
  canvas: {
    label: string;
    help: string;
    zoomIn: string;
    zoomOut: string;
    fit: string;
    reset: string;
    expandAll: string;
    miniMap: string;
    miniMapHelp: string;
    miniMapKeys: string;
    miniMapPosition: string;
    miniMapMatches: string;
    collapse: string;
    expand: string;
    hidden: string;
    zoomLevel: string;
    autoCollapsed: string;
    shortcuts: string;
    shortcutsBody: string;
  };
  kinds: {
    library: string;
    module: string;
    file: string;
    theorem: string;
    function: string;
    definition: string;
    goal: string;
    initialGoal: string;
    step: string;
    validation: string;
    relation: string;
  };
  statuses: {
    validated: string;
    'in-progress': string;
    error: string;
    warning: string;
    unverified: string;
    'not-applicable': string;
    pedagogical: string;
    ai: string;
  };
  statusHelp: {
    validated: string;
    'in-progress': string;
    error: string;
    warning: string;
    unverified: string;
    'not-applicable': string;
    pedagogical: string;
    ai: string;
  };
  reasons: {
    'accepted-by-lean': string;
    'accepted-with-warnings': string;
    elaborating: string;
    'elaboration-failed': string;
    'errors-in-declaration': string;
    'not-elaborated': string;
    'uses-sorry': string;
    'prior-problems': string;
    'adjacent-error': string;
    'lean-error-here': string;
    'lean-warning-here': string;
    'observed-state': string;
    'goal-open': string;
    'goal-admitted': string;
    'goal-abandoned': string;
    'closure-unobserved': string;
    'step-unobserved': string;
    'step-after-error': string;
    stale: string;
    'not-a-proof': string;
    'accepted-despite-neighbours': string;
    'sorry-in-dependency': string;
    'non-standard-axioms': string;
    'accepted-dependency': string;
    'dependency-uses-sorry': string;
    'dependency-sorry-unknown': string;
    'non-standard-axiom': string;
    grouping: string;
    'grouping-reservation': string;
    'no-constant': string;
    'file-not-checked': string;
    'file-unreadable': string;
    'header-error': string;
    'imports-missing-module': string;
    'module-not-found': string;
    'import-resolved': string;
    'kernel-refused': string;
    'kernel-refused-dependency': string;
    'dependency-refused-by-kernel': string;
    'kernel-bypass-undecided': string;
    'kernel-refused-unlocated': string;
  };
  lifecycles: {
    transformed: string;
    closed: string;
    open: string;
    admitted: string;
    abandoned: string;
    unobserved: string;
  };
  effects: {
    transforms: string;
    closes: string;
    'no-change': string;
    unobserved: string;
  };
  relations: {
    states: string;
    consumes: string;
    produces: string;
    'applies-to': string;
    contains: string;
    verdict: string;
    'used-in-statement': string;
    'used-in-proof': string;
    'used-in-both': string;
    'called-in-source': string;
    groups: string;
    imports: string;
  };
  provenance: {
    'lean-direct': string;
    'lean-computed': string;
    pedagogical: string;
    unavailable: string;
    'ai-proposal': string;
  };
  rules: {
    'reported-by-lean': string;
    'block-initial-goal': string;
    'goal-removed-by-step': string;
    'goal-added-by-step': string;
    'goal-first-seen-after-step': string;
    'goal-first-seen-inside-step': string;
    'goal-unchanged-by-step': string;
    'step-inside-declaration': string;
    'goal-origin-unobserved': string;
    'diagnostics-verdict': string;
    'environment-verdict': string;
    'constant-in-term': string;
    'constants-grouped': string;
    'module-membership': string;
    'file-in-project': string;
    'import-in-header': string;
    'imports-grouped': string;
    'module-lookup': string;
    'constant-in-declaration': string;
    'reference-in-source': string;
    'stage-from-server': string;
    'stage-from-analysis': string;
    'stage-from-kernel': string;
    'stage-unobserved': string;
  };
  sources: {
    documentSymbol: string;
    semanticTokens: string;
    hover: string;
    interactiveGoals: string;
    diagnostics: string;
    fileProgress: string;
    documentText: string;
    leanEnvironment: string;
    commandMessages: string;
    kernelReplay: string;
    fileHeader: string;
    projectFiles: string;
  };
  checks: {
    elaboration: string;
    diagnostics: string;
    sorry: string;
    'prior-declarations': string;
    'proof-term': string;
    kernel: string;
    'transitive-axioms': string;
  };
  outcomes: {
    confirmed: string;
    failed: string;
    pending: string;
    'not-observable': string;
    'not-applicable': string;
  };
  coverage: Record<
    | 'files-shown'
    | 'files-unreadable'
    | 'files-header-error'
    | 'declarations-shown'
    | 'declarations-without-constant'
    | 'kernel-accepted'
    | 'kernel-refused'
    | 'kernel-undecided'
    | 'dependencies-shown'
    | 'dependencies-sorry-unknown',
    string
  >;
  coverageTitle: string;
  limitations: {
    'term-proof': string;
    'goals-unavailable': string;
    'tactics-truncated': string;
    'unobserved-steps': string;
    'unobserved-goal-origin': string;
    'unobserved-closure': string;
    'iterations-merged': string;
    'approximate-ranges': string;
    'dependencies-truncated': string;
    'sorry-origin-unknown': string;
    'init-hidden': string;
    'files-truncated': string;
    'libraries-hidden': string;
    'declarations-without-constant': string;
    'declarations-truncated': string;
    'declarations-outside-outline': string;
    'kernel-undecided': string;
    'environment-not-equivalent': string;
    'environment-unknown': string;
    'project-changed-since-open': string;
    'kernel-skipped-by-lake': string;
    'kernel-libraries-trusted': string;
    'kernel-imports-unchecked': string;
    'kernel-project-modules-unknown': string;
    'kernel-refused-unlocated': string;
  };
  inspector: {
    technicalDetails: string;
    rawData: string;
    title: string;
    empty: string;
    code: string;
    position: string;
    showInCode: string;
    openWorkbench: string;
    signature: string;
    hypotheses: string;
    noHypotheses: string;
    target: string;
    goalCase: string;
    goalState: string;
    effect: string;
    goalsCount: string;
    enclosing: string;
    approximateRange: string;
    diagnostics: string;
    noDiagnostics: string;
    leanDoc: string;
    checks: string;
    relations: string;
    incoming: string;
    outgoing: string;
    provenance: string;
    sources: string;
    version: string;
    confidence: string;
    from: string;
    to: string;
    limits: string;
    reading: string;
    axioms: string;
    noAxioms: string;
    standardAxiom: string;
    otherAxiom: string;
    usage: string;
    declaredIn: string;
    thisFile: string;
    openFile: string;
    openDeclaration: string;
    importedModules: string;
    usedConstants: string;
    readAt: string;
  };
  confidence: {
    'formal-lean': string;
    high: string;
    medium: string;
    low: string;
    unverified: string;
  };
  reading: {
    theorem: string;
    definition: string;
    goal: string;
    step: string;
    validation: string;
    edge: string;
    dependency: string;
    group: string;
    projectFile: string;
    otherFile: string;
    library: string;
    missingModule: string;
    declaration: string;
  };
  export: {
    title: string;
    formats: { svg: string; png: string; json: string };
    privacy: string;
    done: string;
    reduced: string;
    failed: string;
    stale: string;
    notAProof: string;
    withAi: string;
    aiTitle: string;
    aiEarlier: string;
  };
  ai: {
    title: string;
    intro: string;
    notConfigured: string;
    unavailable: string;
    sent: string;
    model: string;
    explain: string;
    again: string;
    busy: string;
    outdated: string;
    disclaimer: string;
    writtenBy: string;
    errors: {
      AI_NOT_CONFIGURED: string;
      AI_AUTH_FAILED: string;
      AI_RATE_LIMITED: string;
      AI_REQUEST_FAILED: string;
      other: string;
    };
  };
  compare: {
    title: string;
    available: string;
    intro: string;
    kept: string;
    notKept: string;
    forget: string;
    forgetAll: string;
    choose: string;
    option: string;
    waiting: string;
    verdict: string;
    statementChanged: string;
    statementSame: string;
    code: string;
    lines: { same: string; added: string; removed: string };
    stagesSame: string;
    steps: string;
    goals: string;
    dependencies: string;
    axioms: string;
    kinds: { added: string; removed: string; status: string };
    noChange: string;
    unchanged: string;
    notAnalysed: string;
    provenance: string;
  };
  search: {
    label: string;
    placeholder: string;
    filters: string;
    filtersActive: string;
    hint: string;
    family: string;
    families: Record<
      'declaration' | 'goal' | 'step' | 'validation' | 'dependency' | 'group',
      string
    >;
    count: string;
    position: string;
    none: string;
    next: string;
    previous: string;
    clear: string;
    dimmed: string;
  };
  legend: {
    title: string;
    statuses: string;
    provenance: string;
    relations: string;
    unusedHere: string;
  };
  usages: {
    statement: string;
    proof: string;
    both: string;
  };
  constantKinds: {
    theorem: string;
    def: string;
    axiom: string;
    inductive: string;
    constructor: string;
    recursor: string;
    opaque: string;
    quotient: string;
    unknown: string;
  };
  dependencies: {
    title: string;
    intro: string;
    analyse: string;
    cancel: string;
    running: string;
    runningLong: string;
    done: string;
    sorry: string;
    clean: string;
    refused: string;
    noConstant: string;
    axioms: string;
    waiting: string;
    failed: string;
    errors: {
      ANALYSIS_BUSY: string;
      ANALYSIS_TIMEOUT: string;
      DEPENDENCIES_UNSUPPORTED: string;
      DEPENDENCIES_MISMATCH: string;
      HEADER_FAILED: string;
      PROJECT_NOT_TRUSTED: string;
      ELABORATION_PENDING: string;
      STALE_DOCUMENT: string;
      FILE_NOT_FOUND: string;
    };
  };
  stages: {
    title: string;
    order: string;
    open: string;
    labels: Record<
      'reading' | 'parsing' | 'resolution' | 'elaboration' | 'term' | 'kernel' | 'diagnostics',
      string
    >;
    help: Record<
      'reading' | 'parsing' | 'resolution' | 'elaboration' | 'term' | 'kernel' | 'diagnostics',
      string
    >;
    outcomes: {
      confirmed: string;
      pending: string;
      failed: string;
      'not-observable': string;
      'not-applicable': string;
    };
    reasons: {
      'imports-loaded': string;
      'header-failed': string;
      'stopped-before': string;
      elaborating: string;
      'no-error-reported': string;
      'errors-reported': string;
      'needs-analysis': string;
      'origin-needs-analysis': string;
      analysing: string;
      'not-located': string;
      parsed: string;
      'syntax-errors': string;
      'partial-syntax': string;
      'names-resolved': string;
      'unknown-names': string;
      'names-after-error': string;
      'names-not-marked': string;
      elaborated: string;
      'elaboration-errors': string;
      'elaboration-unknown-names': string;
      'term-complete': string;
      'term-with-hole': string;
      'no-body': string;
      'no-term-after-error': string;
      'no-constant': string;
      'kernel-accepted': string;
      'kernel-refused': string;
      'kernel-refused-dependency': string;
      'kernel-undecided': string;
      'incomplete-proof': string;
      stale: string;
    };
    messages: string;
    line: string;
  };
  levels: {
    label: string;
    project: string;
    file: string;
    element: string;
  };
  projectMap: {
    title: string;
    intro: string;
    load: string;
    reload: string;
    cancel: string;
    running: string;
    done: string;
    missing: string;
    failed: string;
    empty: string;
    emptyHint: string;
  };
  fileMap: {
    title: string;
    intro: string;
    load: string;
    reload: string;
    cancel: string;
    running: string;
    done: string;
    outdated: string;
    failed: string;
    noFile: string;
    noFileHint: string;
  };
  source: {
    title: string;
    hint: string;
    unsaved: string;
  };
}

export const flowTranslations: Record<'fr' | 'en', FlowDictionary> = {
  fr: {
    title: 'Explorateur de validation',
    subtitle: 'Le parcours réel d’une preuve, tel que Lean l’a observé.',
    tip: 'Carte interactive d’un théorème : buts, tactiques et verdict proviennent du serveur Lean. Ce que Lean ne montre pas est indiqué comme non vérifié.',
    file: 'Fichier',
    element: 'Élément',
    chooseFile: 'Choisir un fichier Lean',
    chooseElement: 'Choisir un théorème',
    provableGroup: 'Théorèmes, lemmes et exemples',
    otherGroup: 'Autres déclarations (aucune preuve à explorer)',
    refresh: 'Actualiser',
    noProject: 'Aucun projet ouvert',
    noProjectHint: 'Ouvrez le projet de démonstration ou un projet de l’espace de travail.',
    noSession: 'Lean n’est pas connecté',
    noSessionHint:
      'La carte est construite uniquement à partir des réponses de Lean : connectez le moteur pour l’afficher.',
    noDeclarations: 'Aucune déclaration',
    noDeclarationsHint:
      'Lean ne signale aucune déclaration dans ce fichier. Choisissez un autre fichier, par exemple Phase0Demo/Basic.lean.',
    notAProofTitle: 'Pas un théorème à prouver',
    notAProofBody:
      'Cette déclaration n’est ni un théorème, ni un lemme, ni un exemple : il n’y a ni but ni étape de preuve à afficher.',
    termProofTitle: 'Preuve par terme',
    termProofBody:
      'Cette preuve est écrite directement comme un terme, sans tactique. Lean ne fournit alors aucune étape ni aucun sous-objectif intermédiaire.',
    staleBanner:
      'Le code a changé ou Lean n’est plus connecté : cette carte est celle de la version précédente et aucun statut n’y est confirmé.',
    bridgeLost: 'Connexion au Lean Bridge perdue. Nouvelle tentative automatique…',
    sync: {
      'no-bridge': 'Lean Bridge injoignable',
      'no-session': 'Lean non connecté',
      'no-target': 'Aucun élément choisi',
      unsynced: 'Modification en attente d’envoi',
      syncing: 'Envoi à Lean…',
      loading: 'Lecture des réponses de Lean…',
      elaborating: 'Lean vérifie le fichier…',
      ready: 'Synchronisé avec Lean',
      'file-missing': 'Fichier supprimé ou renommé',
      'declaration-missing': 'Élément absent de cette version',
      'header-failed': 'Imports du fichier en échec',
      error: 'Échec de la synchronisation',
    },
    canvas: {
      label: 'Carte de validation',
      help: 'Flèches : parcourir. Entrée : détails. C : replier ou déplier. / : rechercher. + et − : zoom. F : ajuster. 0 : réinitialiser. Échap : désélectionner.',
      zoomIn: 'Zoom avant',
      zoomOut: 'Zoom arrière',
      fit: 'Ajuster à la fenêtre',
      reset: 'Réinitialiser la vue',
      expandAll: 'Tout déplier',
      miniMap: 'Mini-carte',
      miniMapHelp: 'Cliquez ou glissez pour vous déplacer dans la carte.',
      miniMapKeys:
        'Vue d’ensemble de la carte. Flèches : déplacer la partie visible ; Maj + flèches : plus vite.',
      miniMapPosition:
        'Partie visible : {visible} élément(s) sur {total}, de {left} à {right} % de la largeur et de {top} à {bottom} % de la hauteur.',
      miniMapMatches: '{count} trouvé(s) par la recherche, dont {visible} visible(s).',
      collapse: 'Replier la branche',
      expand: 'Déplier la branche',
      hidden: '{count} masqués',
      zoomLevel: 'Niveau de zoom',
      autoCollapsed:
        'Grande preuve : les branches profondes sont repliées au départ. Dépliez celles qui vous intéressent.',
      shortcuts: 'Raccourcis',
      shortcutsBody:
        'Souris : glisser pour déplacer, Ctrl + molette pour zoomer. Tactile : pincer pour zoomer.',
    },
    kinds: {
      library: 'Bibliothèque',
      module: 'Module',
      file: 'Fichier',
      theorem: 'Théorème',
      function: 'Fonction',
      definition: 'Définition',
      goal: 'But',
      initialGoal: 'But initial',
      step: 'Étape',
      validation: 'Verdict de Lean',
      relation: 'Relation',
    },
    statuses: {
      validated: 'Validé',
      'in-progress': 'En cours (observé)',
      error: 'Erreur',
      warning: 'Avertissement',
      unverified: 'Non vérifié',
      'not-applicable': 'Non applicable',
      pedagogical: 'Pédagogique',
      ai: 'IA',
    },
    statusHelp: {
      validated: 'Lean a terminé cette version et accepte la déclaration.',
      'in-progress': 'État rapporté par Lean, sans acceptation de la déclaration entière.',
      error: 'Lean signale une erreur à cet endroit.',
      warning: 'Lean accepte avec une réserve, par exemple un « sorry ».',
      unverified: 'Lean n’a rien confirmé, ou le code a changé.',
      'not-applicable': 'La notion n’a pas de sens pour cet élément.',
      pedagogical: 'Explication de l’application, sans valeur formelle.',
      ai: 'Proposition d’une IA, sans valeur formelle.',
    },
    reasons: {
      'accepted-by-lean': 'Lean a terminé cette version du fichier et accepte la déclaration.',
      'accepted-with-warnings': 'Lean accepte la déclaration et signale des avertissements.',
      elaborating: 'Lean n’a pas fini de traiter le fichier.',
      'elaboration-failed': 'Lean a interrompu le traitement du fichier.',
      'errors-in-declaration': 'Lean signale au moins une erreur dans cette déclaration.',
      'not-elaborated': 'Lean ne connaît pas cette déclaration dans cette version du fichier.',
      'uses-sorry': 'La preuve utilise « sorry » : elle est admise, pas démontrée.',
      'prior-problems':
        'Aucune erreur ici, mais une déclaration précédente du fichier est en erreur ou utilise « sorry ». Cette preuve peut en dépendre : ce n’est pas vérifié.',
      'adjacent-error':
        'Lean signale une erreur juste après cette déclaration ; on ne peut pas exclure qu’elle la concerne.',
      'lean-error-here': 'Lean signale une erreur sur cette étape.',
      'lean-warning-here': 'Lean signale un avertissement sur cette étape.',
      'observed-state':
        'Lean a rapporté cet état, mais la déclaration entière n’est pas acceptée sans réserve.',
      'goal-open': 'Ce but reste à démontrer.',
      'goal-admitted': 'Ce but est admis par « sorry », pas démontré.',
      'goal-abandoned': 'Ce but a disparu sur une étape en erreur : il n’est pas démontré.',
      'closure-unobserved': 'Aucun état rapporté par Lean ne montre quelle étape a résolu ce but.',
      'step-unobserved': 'Tactique présente dans le code, sans état rapporté par Lean.',
      'step-after-error':
        'Étape située après une erreur : l’état ne change pas et rien ne confirme qu’elle a été exécutée.',
      stale: 'Le code a changé ou Lean n’est plus connecté.',
      'not-a-proof': 'Un axiome est admis par définition : il n’y a rien à prouver.',
      'accepted-despite-neighbours':
        'Lean signale des problèmes ailleurs dans le fichier, mais il accepte cette déclaration et elle ne dépend d’aucun « sorry ».',
      'sorry-in-dependency':
        'Lean ne signale rien ici, mais la preuve repose sur un « sorry » situé dans une déclaration utilisée : elle n’est pas complète.',
      'non-standard-axioms':
        'Lean accepte la déclaration, mais elle dépend d’au moins un axiome hors de la bibliothèque standard. Elle vaut ce que vaut cet axiome.',
      'accepted-dependency': 'Lean connaît cette déclaration et elle ne dépend d’aucun « sorry ».',
      'dependency-uses-sorry': 'Cette déclaration dépend, directement ou non, d’un « sorry ».',
      'dependency-sorry-unknown':
        'L’analyse n’a pas eu le temps de déterminer si cette déclaration dépend d’un « sorry ».',
      'non-standard-axiom':
        'Axiome ajouté hors de la bibliothèque standard de Lean : il est admis sans preuve.',
      grouping: 'Simple regroupement : il n’a pas de statut propre.',
      'grouping-reservation': 'Ce groupe contient au moins une déclaration à examiner.',
      'no-constant':
        'Lean ne conserve pas cette déclaration dans son environnement, par exemple un « example » : ses liens ne sont pas connus.',
      'file-not-checked':
        'Cette carte lit seulement les imports. Elle ne dit pas si le contenu du fichier est valide.',
      'file-unreadable': 'Le fichier n’a pas pu être lu : ses imports sont inconnus.',
      'header-error': 'Lean signale une erreur dans les lignes d’import de ce fichier.',
      'imports-missing-module': 'Ce fichier importe au moins un module introuvable.',
      'module-not-found':
        'Ni source ni fichier compilé trouvé pour ce module. Il manque peut-être une dépendance à installer ou à compiler.',
      'import-resolved': 'Le module importé existe. Un import ne valide rien à lui seul.',
      'kernel-refused':
        'Le noyau de Lean refuse cette déclaration, sans qu’aucune erreur ait été signalée : son contrôle a sans doute été contourné.',
      'kernel-refused-dependency':
        'Cette déclaration repose sur une autre, que le noyau de Lean refuse.',
      'dependency-refused-by-kernel':
        'Le noyau de Lean refuse cette déclaration, ou une autre dont elle dépend.',
      'kernel-bypass-undecided':
        'Non vérifié : le contrôle du noyau peut avoir été désactivé (debug.skipKernelTC) et la seconde vérification par le noyau n’a pas pu conclure.',
      'kernel-refused-unlocated':
        'Le noyau de Lean refuse une constante de ce fichier qui n’a pas de place dans le texte (ajoutée par une commande).',
    },
    lifecycles: {
      transformed: 'Remplacé par d’autres buts',
      closed: 'Fermé',
      open: 'Ouvert',
      admitted: 'Admis (sorry)',
      abandoned: 'Abandonné après erreur',
      unobserved: 'Résolution non observée',
    },
    effects: {
      transforms: 'Remplace le but par de nouveaux buts',
      closes: 'Ferme le but',
      'no-change': 'Ne change pas les buts',
      unobserved: 'Effet non observé',
    },
    relations: {
      states: 'énonce',
      consumes: 'est traité par',
      produces: 'produit',
      'applies-to': 'est visé par',
      contains: 'contient',
      verdict: 'a pour verdict',
      'used-in-statement': 'utilise dans l’énoncé',
      'used-in-proof': 'utilise dans la preuve',
      'used-in-both': 'utilise (énoncé et preuve)',
      'called-in-source': 'appelle dans le source (bloc mutual)',
      groups: 'contient',
      imports: 'importe',
    },
    provenance: {
      'lean-direct': 'Fourni directement par Lean',
      'lean-computed': 'Calculé à partir de données de Lean',
      pedagogical: 'Pédagogique',
      unavailable: 'Indisponible ou non vérifié',
      'ai-proposal': 'Proposition d’IA',
    },
    rules: {
      'reported-by-lean': 'Information renvoyée telle quelle par le serveur Lean.',
      'block-initial-goal': 'But rapporté par Lean à l’entrée du bloc « by ».',
      'goal-removed-by-step':
        'Ce but figure dans l’état rapporté avant l’étape et n’y figure plus après.',
      'goal-added-by-step': 'Ce but ne figure que dans l’état rapporté après l’étape.',
      'goal-first-seen-after-step':
        'Ce but apparaît au début de l’étape suivante, qui suit immédiatement celle-ci dans la même séquence.',
      'goal-first-seen-inside-step':
        'Ce but apparaît pour la première fois à l’intérieur de cette étape.',
      'goal-unchanged-by-step':
        'Ce but est le premier de l’état avant l’étape et il est inchangé après.',
      'step-inside-declaration':
        'Lean situe cette étape dans la déclaration, sans la relier à un but.',
      'goal-origin-unobserved':
        'Lean rapporte ce but, mais aucun état observé ne montre quelle étape l’a créé. La relation indique seulement l’appartenance à la déclaration.',
      'diagnostics-verdict':
        'Déduit de la fin du traitement du fichier, des diagnostics de Lean pour cette version et de la présence de « sorry ».',
      'environment-verdict':
        'Déduit des diagnostics de Lean pour cette version et des axiomes lus dans son environnement.',
      'constant-in-term':
        'Cette constante figure dans l’énoncé ou dans le terme de preuve construit par Lean. Celles que Lean génère pour la preuve sont remplacées par ce qu’elles utilisent.',
      'constants-grouped':
        'Regroupe les constantes utilisées selon leur fichier ou le premier élément du nom de leur module.',
      'module-membership': 'Lean indique dans quel module cette constante est déclarée.',
      'file-in-project':
        'Fichier présent dans le dossier du projet. Son statut vient seulement de l’en-tête lu par Lean.',
      'import-in-header':
        'Lean a lu cet import dans l’en-tête du fichier, puis l’a associé à un fichier comme il le fait pour compiler.',
      'imports-grouped': 'Regroupe les modules importés d’après le premier élément de leur nom.',
      'module-lookup':
        'Lean a lu cet import, mais aucun fichier ne correspond dans ses chemins de recherche.',
      'constant-in-declaration':
        'Des constantes de la première déclaration utilisent des constantes de la seconde. Chacune est rattachée à une déclaration par la position que Lean lui donne.',
      'reference-in-source':
        'Dans un bloc « mutual », le source de la première déclaration appelle la seconde : l’élaborateur de Lean a résolu ce nom à cet endroit. Le terme compilé passe par un point fixe auxiliaire et ne le montre pas.',
      'stage-from-server': 'Déduit de l’avancement du fichier et des diagnostics du serveur Lean.',
      'stage-from-analysis':
        'Déduit d’une seconde lecture du fichier, commande par commande : Lean y sépare les erreurs de syntaxe des autres.',
      'stage-from-kernel':
        'Le noyau de Lean a reçu une seconde fois la déclaration et celles du fichier dont elle dépend. Les fichiers importés ne sont pas revérifiés.',
      'stage-unobserved': 'Lean ne fournit pas cette information ici.',
    },
    sources: {
      documentSymbol: 'plan du document',
      semanticTokens: 'jetons sémantiques',
      hover: 'survol (bornes et documentation)',
      interactiveGoals: 'états de buts (RPC)',
      diagnostics: 'diagnostics',
      fileProgress: 'avancement du fichier',
      documentText: 'texte entre deux étapes',
      leanEnvironment: 'environnement de Lean (seconde lecture du fichier)',
      commandMessages: 'messages de Lean, commande par commande',
      kernelReplay: 'seconde vérification par le noyau',
      fileHeader: 'en-têtes des fichiers, lus par Lean',
      projectFiles: 'dossier du projet',
    },
    checks: {
      elaboration: 'Élaboration de la déclaration',
      diagnostics: 'Aucune erreur signalée',
      sorry: 'Aucun « sorry » dans la déclaration',
      'prior-declarations': 'Déclarations précédentes du fichier sans erreur ni « sorry »',
      'proof-term': 'Construction du terme de preuve',
      kernel: 'Contrôle par le noyau',
      'transitive-axioms': 'Axiomes utilisés (#print axioms)',
    },
    outcomes: {
      confirmed: 'confirmé',
      failed: 'non satisfait',
      pending: 'en attente',
      'not-observable': 'non observable',
      'not-applicable': 'non applicable',
    },
    coverageTitle: 'Ce que couvre cette carte',
    coverage: {
      'files-shown':
        '{count} fichier affiché sur {total} trouvés dans le projet|{count} fichier affiché sur {total} trouvés dans le projet|{count} fichiers affichés sur {total} trouvés dans le projet',
      'files-unreadable':
        '{count} fichier illisible|{count} fichier illisible|{count} fichiers illisibles',
      'files-header-error':
        '{count} fichier dont Lean ne lit pas l’en-tête|{count} fichier dont Lean ne lit pas l’en-tête|{count} fichiers dont Lean ne lit pas l’en-tête',
      'declarations-shown':
        '{count} déclaration affichée sur {total}|{count} déclaration affichée sur {total}|{count} déclarations affichées sur {total}',
      'declarations-without-constant':
        '{count} déclaration sans constante dans l’environnement de Lean (non analysée)|{count} déclaration sans constante dans l’environnement de Lean (non analysée)|{count} déclarations sans constante dans l’environnement de Lean (non analysées)',
      'kernel-accepted':
        '{count} constante sur {total} acceptée par la seconde vérification du noyau|{count} constante sur {total} acceptée par la seconde vérification du noyau|{count} constantes sur {total} acceptées par la seconde vérification du noyau',
      'kernel-refused':
        '{count} constante sur {total} refusée par le noyau|{count} constante sur {total} refusée par le noyau|{count} constantes sur {total} refusées par le noyau',
      'kernel-undecided':
        '{count} constante sur {total} sans réponse du noyau (indécise)|{count} constante sur {total} sans réponse du noyau (indécise)|{count} constantes sur {total} sans réponse du noyau (indécises)',
      'dependencies-shown':
        '{count} constante utilisée affichée sur {total}|{count} constante utilisée affichée sur {total}|{count} constantes utilisées affichées sur {total}',
      'dependencies-sorry-unknown':
        '{count} constante dont l’absence de « sorry » n’a pas pu être établie|{count} constante dont l’absence de « sorry » n’a pas pu être établie|{count} constantes dont l’absence de « sorry » n’a pas pu être établie',
    },
    limitations: {
      'term-proof': 'Preuve par terme : aucune étape intermédiaire n’est fournie.',
      'goals-unavailable':
        'Les états de buts structurés sont indisponibles : les relations entre buts et étapes ne sont pas affichées.',
      'tactics-truncated':
        'Preuve très longue : seules les 200 premières tactiques ont été observées.',
      'unobserved-steps': 'Certaines tactiques n’ont aucun état rapporté par Lean.',
      'unobserved-goal-origin':
        'L’origine de certains buts n’est pas observable (par exemple après « case … => », qui renomme le but).',
      'unobserved-closure': 'La résolution de certains buts n’est pas observable.',
      'iterations-merged':
        'Une tactique répétée (repeat, all_goals…) est montrée comme une seule étape : Lean fusionne les états de chaque passage, qui ne peuvent pas être distingués.',
      'approximate-ranges':
        'Lean ne donne pas les bornes exactes de certaines tactiques non documentées.',
      'dependencies-truncated':
        'Très nombreuses dépendances : seules les 500 premières sont affichées.',
      'sorry-origin-unknown':
        'Pour certaines dépendances, l’analyse n’a pas déterminé si elles reposent sur « sorry ».',
      'init-hidden': 'Le module « Init », importé automatiquement par Lean, n’est pas affiché.',
      'files-truncated': 'Très grand projet : seuls les 500 premiers fichiers sont affichés.',
      'libraries-hidden':
        'Les éléments venant des bibliothèques ne sont pas affichés ici. La carte d’une déclaration les montre.',
      'declarations-without-constant':
        'Lean ne conserve pas certaines déclarations, comme les « example » : elles apparaissent sans lien.',
      'declarations-truncated':
        'Fichier très long : seules les 400 premières déclarations sont affichées.',
      'declarations-outside-outline':
        'Le serveur Lean ne liste pas les déclarations d’un bloc « mutual » : elles n’ont pas de carte détaillée. Leurs appels réciproques apparaissent ici, lus dans le source par l’élaborateur de Lean.',
      'kernel-undecided':
        'Pour certaines déclarations, la seconde vérification par le noyau n’a pas pu conclure.',
      'environment-not-equivalent':
        'La seconde vérification n’a pas tourné dans le même environnement que la session Lean (autre version de Lean ou options Lake non appliquées) : ce qu’elle accepte n’est pas présenté comme confirmé. Relancez la session Lean.',
      'project-changed-since-open':
        'Un fichier du projet ou sa configuration (lakefile, lean-toolchain) a changé sur le disque depuis que Lean a ouvert ce fichier : Lean n’a pas relu ses imports. Rouvrez le fichier, ou relancez la session Lean, puis analysez à nouveau.',
      'environment-unknown':
        'Impossible d’établir que la seconde vérification a tourné dans le même environnement que la session Lean (options Lake ou version illisibles) : ce qu’elle accepte n’est pas présenté comme confirmé.',
      'kernel-skipped-by-lake':
        'Le lakefile désactive le contrôle du noyau (debug.skipKernelTC) : seule la seconde vérification par le noyau compte.',
      'kernel-libraries-trusted':
        'Les constantes des bibliothèques (Lean, Mathlib…) sont reprises de leurs fichiers compilés, sans nouvelle vérification par le noyau.',
      'kernel-imports-unchecked':
        'Certaines constantes importées des autres fichiers du projet n’ont pas pu être revérifiées par le noyau (types inductifs, délai dépassé, code compilé).',
      'kernel-project-modules-unknown':
        'Dossier de compilation Lake introuvable : les constantes importées sont toutes traitées comme venant de bibliothèques, sans nouvelle vérification.',
      'kernel-refused-unlocated':
        'Le noyau de Lean refuse une constante de ce fichier qui n’a pas de place dans le texte (ajoutée par une commande) : voir les journaux techniques.',
    },
    inspector: {
      technicalDetails: 'Détails techniques',
      rawData: 'Données brutes',
      title: 'Détails',
      empty: 'Choisissez un nœud ou une relation pour voir son contenu et son origine.',
      code: 'Code Lean',
      position: 'Position',
      showInCode: 'Voir dans le code',
      openWorkbench: 'Ouvrir dans l’espace de travail',
      signature: 'Signature',
      hypotheses: 'Hypothèses',
      noHypotheses: 'Aucune hypothèse.',
      target: 'À démontrer',
      goalCase: 'Cas',
      goalState: 'État du but',
      effect: 'Effet',
      goalsCount: 'Buts : {before} avant, {after} après',
      enclosing: 'À l’intérieur de',
      approximateRange: 'Lean ne donne ici que la position du mot-clé.',
      diagnostics: 'Diagnostics de Lean',
      noDiagnostics: 'Aucun diagnostic à cet endroit.',
      leanDoc: 'Documentation de Lean',
      checks: 'Vérifications',
      relations: 'Relations',
      incoming: 'Depuis',
      outgoing: 'Vers',
      provenance: 'Provenance',
      sources: 'Sources',
      version: 'Version {version} du document, lue à {time}',
      confidence: 'Confiance',
      from: 'De',
      to: 'Vers',
      limits: 'Limites de cette carte',
      reading: 'Comment lire cet élément',
      axioms: 'Axiomes utilisés',
      noAxioms: 'Aucun axiome.',
      standardAxiom: 'standard',
      otherAxiom: 'hors bibliothèque standard',
      usage: 'Utilisation',
      declaredIn: 'Déclaré dans',
      thisFile: 'ce fichier',
      openFile: 'Voir les déclarations de ce fichier',
      openDeclaration: 'Ouvrir la carte de cet élément',
      importedModules: 'Modules importés',
      usedConstants: 'Constantes utilisées',
      readAt: 'Lu à {time}',
    },
    confidence: {
      'formal-lean': 'donnée de Lean',
      high: 'calcul déterministe sur des données de Lean',
      medium: 'moyenne',
      low: 'faible',
      unverified: 'non vérifié',
    },
    reading: {
      theorem:
        'Un théorème est un énoncé. Les flèches mènent aux buts que Lean demande de démontrer, puis aux étapes de la preuve.',
      definition:
        'Une définition introduit un objet ou une fonction ; elle n’énonce rien à prouver.',
      goal: 'Un but réunit des hypothèses (ce que l’on sait) et une conclusion (ce qu’il faut démontrer).',
      step: 'Une étape est une tactique : elle ferme un but ou le remplace par des buts plus simples.',
      validation:
        'Le verdict résume ce que Lean signale pour cette version. Les contrôles « non observables » ont lieu dans Lean, mais son serveur ne les rapporte pas séparément.',
      edge: 'Une relation relie deux éléments ; son origine indique exactement pourquoi elle est affichée.',
      dependency:
        'Cet élément est utilisé par la déclaration analysée. Le voir dans la preuve ne signifie pas que l’auteur l’a écrit : les tactiques en ajoutent.',
      group: 'Ce nœud rassemble des déclarations utilisées. Dépliez-le pour les voir une par une.',
      projectFile:
        'Un fichier regroupe des déclarations. Les flèches partent vers les fichiers et les bibliothèques qu’il importe.',
      otherFile:
        'Les déclarations de ce fichier utilisent des éléments de cet autre fichier du projet. Choisissez une flèche pour voir lesquels.',
      library:
        'Cette bibliothèque n’appartient pas au projet. Choisissez une flèche pour voir les modules importés.',
      missingModule:
        'Un module est un fichier Lean désigné par son nom. Tant que celui-ci manque, les fichiers qui l’importent ne peuvent pas être vérifiés.',
      declaration:
        'Les flèches partent vers les déclarations que celle-ci utilise, dans son énoncé ou dans sa preuve.',
    },
    export: {
      title: 'Exporter',
      formats: {
        svg: 'Image vectorielle de la carte affichée, à agrandir sans perte.',
        png: 'Image de la carte affichée, à insérer partout.',
        json: 'Toutes les données de la carte, branches repliées comprises.',
      },
      privacy:
        'Le fichier reste sur cet ordinateur. Il contient le code et les messages de Lean, sans le chemin du dossier.',
      done: 'Fichier préparé : {name}',
      reduced: 'Carte très grande : l’image a été réduite ; préférez le SVG.',
      failed: 'Export impossible dans ce navigateur.',
      stale: 'Code modifié depuis la vérification : aucun statut n’est confirmé.',
      notAProof:
        'Statuts rapportés par Lean au moment de la capture. Seul Lean 4 établit la validité d’une preuve.',
      withAi: 'Joindre les explications de l’IA ({count})',
      aiTitle: 'Explications de l’IA : propositions, non vérifiées par Lean',
      aiEarlier: 'Écrite pour une version précédente de cet élément.',
    },
    ai: {
      title: 'Explication par l’IA',
      intro:
        'Une explication en langage courant de cet élément, rédigée par un modèle gratuit. C’est une proposition : elle ne vérifie rien et ne change aucun statut.',
      notConfigured:
        'Assistant non configuré : renseignez une clé OpenRouter et un modèle gratuit dans les Paramètres.',
      unavailable:
        'Disponible quand Lean a fini de vérifier la version affichée, pour une déclaration, un but, une étape, le verdict ou une constante utilisée.',
      sent: 'Envoyé à OpenRouter : le nom de la déclaration, le code de l’élément, ses buts et hypothèses, les messages de Lean et son statut. Rien d’autre du projet, ni le chemin du dossier.',
      model: 'Modèle : {model}.',
      explain: 'Expliquer cet élément',
      again: 'Expliquer de nouveau',
      busy: 'L’IA rédige son explication…',
      outdated:
        'Écrite pour une version précédente de cet élément : elle peut ne plus correspondre.',
      disclaimer:
        'Proposition d’IA, non vérifiée par Lean. Seul Lean 4 établit la validité d’une preuve.',
      writtenBy: 'Rédigée par {model}.',
      errors: {
        AI_NOT_CONFIGURED: 'Assistant non configuré.',
        AI_AUTH_FAILED: 'OpenRouter a refusé la clé.',
        AI_RATE_LIMITED: 'Limite des modèles gratuits atteinte : réessayez plus tard.',
        AI_REQUEST_FAILED: 'OpenRouter n’a pas répondu à temps ou a échoué : réessayez.',
        other: 'L’explication n’a pas pu être obtenue.',
      },
    },
    compare: {
      title: 'Comparer avec une version précédente',
      available: '{count} version conservée|{count} version conservée|{count} versions conservées',
      intro:
        'Chaque version a été vérifiée par Lean séparément. La comparaison, calculée par l’application, montre ce qui a changé ; elle ne dit pas laquelle est juste.',
      kept: 'Les 8 dernières versions sont conservées sur cet ordinateur, même après la fermeture. Les verdicts anciens sont ceux de leur date.',
      notKept: 'Le navigateur refuse le stockage : les versions seront perdues à la fermeture.',
      forget: 'Oublier cet élément',
      forgetAll: 'Oublier tous les éléments',
      choose: 'Version précédente',
      option: '{time} · {status}',
      waiting: 'En attente de Lean pour la version affichée.',
      verdict: 'Verdict',
      statementChanged: 'L’énoncé a changé.',
      statementSame: 'L’énoncé est identique.',
      code: 'Code',
      lines: { same: 'inchangée', added: 'ajoutée', removed: 'retirée' },
      stagesSame: 'Aucune étape n’a changé.',
      steps: 'Étapes de la preuve',
      goals: 'Buts',
      dependencies: 'Dépendances',
      axioms: 'Axiomes',
      kinds: { added: 'Ajouté :', removed: 'Retiré :', status: 'Statut changé :' },
      noChange: 'Aucun changement ({count} identiques).',
      unchanged: '{count} autres identiques.',
      notAnalysed:
        'Non comparable : il faut analyser les dépendances des deux versions, sans dépasser la limite d’affichage.',
      provenance:
        'Provenance : calculé à partir de données de Lean. Les éléments sont rapprochés par leur texte, dans l’ordre ; les identifiants internes de Lean changent à chaque vérification.',
    },
    search: {
      label: 'Rechercher dans la carte',
      placeholder: 'Nom, but, tactique…',
      filters: 'Filtres',
      filtersActive: 'Filtres ({count})',
      hint: 'Les éléments hors critères sont estompés, jamais retirés. Sans choix dans une ligne, tout y est accepté.',
      family: 'Éléments',
      families: {
        declaration: 'Déclarations',
        goal: 'Buts',
        step: 'Étapes',
        validation: 'Verdict',
        dependency: 'Dépendances',
        group: 'Fichiers et modules',
      },
      count: 'Résultats : {count}',
      position: 'Résultat {index} sur {count}',
      none: 'Aucun résultat',
      next: 'Résultat suivant',
      previous: 'Résultat précédent',
      clear: 'Effacer la recherche et les filtres',
      dimmed: 'Hors de la recherche',
    },
    legend: {
      title: 'Légende',
      statuses: 'Statuts',
      provenance: 'Provenance',
      relations: 'Relations',
      unusedHere: 'non utilisé dans cette carte',
    },
    usages: {
      statement: 'Dans l’énoncé',
      proof: 'Dans la preuve',
      both: 'Dans l’énoncé et dans la preuve',
    },
    constantKinds: {
      theorem: 'Théorème',
      def: 'Définition',
      axiom: 'Axiome',
      inductive: 'Type inductif',
      constructor: 'Constructeur',
      recursor: 'Récurseur',
      opaque: 'Constante opaque',
      quotient: 'Quotient',
      unknown: 'Constante',
    },
    dependencies: {
      title: 'Dépendances et axiomes',
      intro:
        'Affiche ce que l’énoncé et la preuve utilisent, détecte les « sorry » cachés et fait revérifier la preuve par le noyau. Lean relit le fichier : quelques secondes, davantage avec Mathlib.',
      analyse: 'Analyser les dépendances',
      cancel: 'Annuler',
      running: 'Lean analyse les dépendances…',
      runningLong: 'Toujours en cours : le premier chargement de Mathlib peut être long.',
      done: '{count} dépendances directes, regroupées par fichier et par bibliothèque.',
      sorry: 'La preuve repose sur un « sorry ».',
      clean: 'Aucun « sorry » ni axiome ajouté.',
      refused: 'Le noyau de Lean refuse la preuve de « {name} ».',
      noConstant:
        'Les étapes sont connues, mais pas les dépendances : Lean ne conserve pas cette déclaration dans son environnement.',
      axioms: 'Axiomes hors bibliothèque standard : {names}.',
      waiting: 'Disponible dès que Lean a fini de vérifier cette version.',
      failed: 'Analyse impossible. La carte n’affiche que les réponses du serveur Lean.',
      errors: {
        ANALYSIS_BUSY: 'Une autre analyse est déjà en cours. Réessayez quand elle sera terminée.',
        ANALYSIS_TIMEOUT: 'L’analyse a dépassé le délai maximal et a été arrêtée.',
        DEPENDENCIES_UNSUPPORTED:
          'Cette version de Lean ou ce projet n’est pas pris en charge par l’analyse.',
        DEPENDENCIES_MISMATCH:
          'La seconde vérification ne donne pas les mêmes erreurs que le serveur Lean, par exemple à cause d’options du projet. Le résultat est écarté.',
        HEADER_FAILED: 'Lean n’a pas pu lire l’en-tête du fichier ou charger un import.',
        PROJECT_NOT_TRUSTED: 'Le projet doit être approuvé avant toute analyse.',
        ELABORATION_PENDING: 'Lean vérifie encore ce fichier. Réessayez dans un instant.',
        STALE_DOCUMENT: 'Le code a changé pendant l’analyse. Relancez-la.',
        FILE_NOT_FOUND: 'Le fichier a été supprimé ou renommé.',
      },
    },
    stages: {
      title: 'Étapes de la validation',
      order:
        'Ordre simplifié : Lean traite le fichier commande par commande et résout les noms pendant l’élaboration.',
      open: 'Choisissez une étape pour voir son explication et les messages de Lean.',
      labels: {
        reading: 'Lecture et imports',
        parsing: 'Analyse syntaxique',
        resolution: 'Résolution des noms',
        elaboration: 'Élaboration',
        term: 'Terme',
        kernel: 'Noyau',
        diagnostics: 'Diagnostics',
      },
      help: {
        reading:
          'Lean lit l’en-tête du fichier et charge les modules importés. Sans eux, il ne traite aucune déclaration.',
        parsing:
          'Lean découpe le texte en commandes selon sa grammaire. Il vérifie la forme, pas encore le sens.',
        resolution:
          'Lean cherche à quoi correspond chaque nom : une hypothèse, une définition du fichier ou un théorème d’une bibliothèque.',
        elaboration:
          'Lean exécute les tactiques, vérifie les types et complète ce qui est sous-entendu, pour construire un terme.',
        term: 'Une preuve aboutit à un terme complet. Un « sorry » y laisse un trou.',
        kernel:
          'Le noyau est le petit programme qui contrôle le terme final. C’est lui qui garantit la preuve, pas les tactiques.',
        diagnostics: 'Ce sont les messages que Lean publie pour cette déclaration.',
      },
      outcomes: {
        confirmed: 'confirmée',
        pending: 'en cours',
        failed: 'échouée',
        'not-observable': 'non observable',
        'not-applicable': 'non applicable',
      },
      reasons: {
        'imports-loaded': 'Lean a chargé les imports et listé cette déclaration.',
        'header-failed':
          'Lean n’a pas pu lire l’en-tête du fichier ou charger un import. Il n’a traité aucune déclaration.',
        'stopped-before': 'Lean s’est arrêté à l’en-tête du fichier, avant cette étape.',
        elaborating: 'Lean vérifie encore le fichier.',
        'no-error-reported': 'Lean a fini de vérifier cette version sans signaler d’erreur ici.',
        'errors-reported': 'Lean signale au moins une erreur.',
        'needs-analysis':
          'Le serveur Lean ne le dit pas. « Analyser les dépendances » permet de le savoir.',
        'origin-needs-analysis':
          'Lean signale une erreur ici ou juste après, sans dire de quelle étape elle vient. « Analyser les dépendances » permet de le savoir.',
        analysing: 'L’analyse est en cours.',
        'not-located': 'L’analyse n’a pas retrouvé la commande de cette déclaration.',
        parsed: 'Lean a lu la déclaration entière sans erreur de syntaxe.',
        'syntax-errors': 'Le texte ne respecte pas la grammaire de Lean.',
        'partial-syntax':
          'À cause de l’erreur de syntaxe, Lean a continué avec un texte incomplet et peut taire les erreurs suivantes.',
        'names-resolved': 'Lean n’a laissé aucun nom inconnu.',
        'unknown-names': 'Lean ne trouve pas au moins un nom.',
        'names-after-error':
          'Lean n’a signalé aucun nom inconnu, mais une autre erreur a pu l’arrêter avant qu’il cherche tous les noms.',
        'names-not-marked':
          'Cette version de Lean ne distingue pas un nom inconnu des autres erreurs. Lisez les messages de l’élaboration.',
        elaborated: 'Lean a élaboré la déclaration sans erreur.',
        'elaboration-errors': 'Lean signale au moins une erreur pendant l’élaboration.',
        'elaboration-unknown-names':
          'Au moins un nom est inconnu : voir l’étape « Résolution des noms ».',
        'term-complete': 'Lean a enregistré un terme complet, sans « sorry ».',
        'term-with-hole':
          'Le terme contient un trou : un « sorry » écrit dans le code, ou ajouté par Lean après une erreur.',
        'no-body': 'Cette déclaration n’a pas de terme, par exemple un axiome ou un type inductif.',
        'no-term-after-error': 'À cause de l’erreur, Lean n’a enregistré aucun terme.',
        'no-constant':
          'Lean ne conserve pas cette déclaration dans son environnement, par exemple un « example ».',
        'kernel-accepted':
          'Le noyau accepte la déclaration et toutes celles du fichier dont elle dépend.',
        'kernel-refused':
          'Le noyau refuse cette déclaration. Son contrôle a sans doute été contourné.',
        'kernel-refused-dependency': 'Le noyau refuse « {name} », dont cette déclaration dépend.',
        'kernel-undecided':
          'La seconde vérification n’a pas pu conclure, par exemple parce que la preuve exécute du code compilé.',
        'incomplete-proof':
          'La preuve repose sur un « sorry ». Le noyau accepte un tel terme, mais cela ne prouve rien.',
        stale: 'Le code a changé : cette étape n’est plus confirmée.',
      },
      messages: 'Messages de Lean',
      line: 'ligne {line}',
    },
    levels: {
      label: 'Niveau de la carte',
      project: 'Projet',
      file: 'Fichier',
      element: 'Élément',
    },
    projectMap: {
      title: 'Fichiers du projet',
      intro: 'Affiche les fichiers Lean du projet et leurs imports.',
      load: 'Lire les imports',
      reload: 'Relire les imports',
      cancel: 'Annuler',
      running: 'Lean lit les imports des fichiers…',
      done: '{count} fichiers. Choisissez un fichier pour voir ses déclarations.',
      missing: 'Au moins un module importé est introuvable.',
      failed: 'Lecture des imports impossible.',
      empty: 'Aucun fichier Lean',
      emptyHint: 'Ce projet ne contient aucun fichier Lean.',
    },
    fileMap: {
      title: 'Déclarations du fichier',
      intro:
        'Affiche quelles déclarations s’utilisent entre elles. Lean vérifie le fichier une seconde fois : quelques secondes, davantage avec Mathlib.',
      load: 'Analyser le fichier',
      reload: 'Analyser de nouveau',
      cancel: 'Annuler',
      running: 'Lean analyse le fichier…',
      done: '{count} déclarations. Choisissez-en une pour ouvrir sa carte.',
      outdated: 'Le code a changé depuis l’analyse.',
      failed: 'Analyse impossible.',
      noFile: 'Aucun fichier choisi',
      noFileHint: 'Choisissez un fichier Lean dans la liste ou sur la carte du projet.',
    },
    source: {
      title: 'Code source',
      hint: 'Modifications en mémoire, envoyées automatiquement à Lean après une courte pause.',
      unsaved: 'Non enregistré sur le disque',
    },
  },
  en: {
    title: 'Validation explorer',
    subtitle: 'The actual path of a proof, as observed by Lean.',
    tip: 'Interactive map of a theorem: goals, tactics and verdict come from the Lean server. Anything Lean does not expose is shown as unverified.',
    file: 'File',
    element: 'Element',
    chooseFile: 'Choose a Lean file',
    chooseElement: 'Choose a theorem',
    provableGroup: 'Theorems, lemmas and examples',
    otherGroup: 'Other declarations (no proof to explore)',
    refresh: 'Refresh',
    noProject: 'No project open',
    noProjectHint: 'Open the demo project or a project from your workspace.',
    noSession: 'Lean is not connected',
    noSessionHint:
      'The map is built only from what Lean answers: connect the engine to display it.',
    noDeclarations: 'No declaration',
    noDeclarationsHint:
      'Lean reports no declaration in this file. Choose another file, such as Phase0Demo/Basic.lean.',
    notAProofTitle: 'Not a theorem to prove',
    notAProofBody:
      'This declaration is not a theorem, a lemma or an example: there is no goal and no proof step to display.',
    termProofTitle: 'Term proof',
    termProofBody:
      'This proof is written directly as a term, without tactics. Lean then provides no step and no intermediate subgoal.',
    staleBanner:
      'The code changed or Lean is disconnected: this map describes the previous version and confirms no status.',
    bridgeLost: 'Connection to the Lean Bridge lost. Retrying automatically…',
    sync: {
      'no-bridge': 'Lean Bridge unreachable',
      'no-session': 'Lean not connected',
      'no-target': 'No element chosen',
      unsynced: 'Edit waiting to be sent',
      syncing: 'Sending to Lean…',
      loading: 'Reading Lean’s answers…',
      elaborating: 'Lean is checking the file…',
      ready: 'In sync with Lean',
      'file-missing': 'File deleted or renamed',
      'declaration-missing': 'Element absent from this version',
      'header-failed': 'Imports of the file failed',
      error: 'Synchronization failed',
    },
    canvas: {
      label: 'Validation map',
      help: 'Arrows: move. Enter: details. C: collapse or expand. /: search. + and −: zoom. F: fit. 0: reset. Escape: clear selection.',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      fit: 'Fit to window',
      reset: 'Reset view',
      expandAll: 'Expand all',
      miniMap: 'Mini-map',
      miniMapHelp: 'Click or drag to move around the map.',
      miniMapKeys: 'Overview of the map. Arrows: move the visible part; Shift + arrows: faster.',
      miniMapPosition:
        'Visible part: {visible} element(s) of {total}, from {left} to {right}% of the width and from {top} to {bottom}% of the height.',
      miniMapMatches: '{count} found by the search, {visible} of them visible.',
      collapse: 'Collapse branch',
      expand: 'Expand branch',
      hidden: '{count} hidden',
      zoomLevel: 'Zoom level',
      autoCollapsed:
        'Large proof: deep branches start collapsed. Expand the ones you are interested in.',
      shortcuts: 'Shortcuts',
      shortcutsBody: 'Mouse: drag to move, Ctrl + wheel to zoom. Touch: pinch to zoom.',
    },
    kinds: {
      library: 'Library',
      module: 'Module',
      file: 'File',
      theorem: 'Theorem',
      function: 'Function',
      definition: 'Definition',
      goal: 'Goal',
      initialGoal: 'Initial goal',
      step: 'Step',
      validation: 'Lean’s verdict',
      relation: 'Relation',
    },
    statuses: {
      validated: 'Validated',
      'in-progress': 'In progress (observed)',
      error: 'Error',
      warning: 'Warning',
      unverified: 'Unverified',
      'not-applicable': 'Not applicable',
      pedagogical: 'Pedagogical',
      ai: 'AI',
    },
    statusHelp: {
      validated: 'Lean finished this version and accepts the declaration.',
      'in-progress': 'State reported by Lean, without acceptance of the whole declaration.',
      error: 'Lean reports an error here.',
      warning: 'Lean accepts with a reservation, such as a “sorry”.',
      unverified: 'Lean confirmed nothing, or the code changed.',
      'not-applicable': 'The notion does not apply to this element.',
      pedagogical: 'Explanation by the application, without formal value.',
      ai: 'AI proposal, without formal value.',
    },
    reasons: {
      'accepted-by-lean': 'Lean finished this version of the file and accepts the declaration.',
      'accepted-with-warnings': 'Lean accepts the declaration and reports warnings.',
      elaborating: 'Lean has not finished processing the file.',
      'elaboration-failed': 'Lean stopped processing the file.',
      'errors-in-declaration': 'Lean reports at least one error in this declaration.',
      'not-elaborated': 'Lean does not know this declaration in this version of the file.',
      'uses-sorry': 'The proof uses “sorry”: it is admitted, not proved.',
      'prior-problems':
        'No error here, but an earlier declaration of the file has an error or uses “sorry”. This proof may depend on it: that is not verified.',
      'adjacent-error':
        'Lean reports an error right after this declaration; it cannot be ruled out that it concerns it.',
      'lean-error-here': 'Lean reports an error on this step.',
      'lean-warning-here': 'Lean reports a warning on this step.',
      'observed-state':
        'Lean reported this state, but does not accept the whole declaration without reservation.',
      'goal-open': 'This goal remains to be proved.',
      'goal-admitted': 'This goal is admitted by “sorry”, not proved.',
      'goal-abandoned': 'This goal disappeared on a failing step: it is not proved.',
      'closure-unobserved': 'No state reported by Lean shows which step solved this goal.',
      'step-unobserved': 'Tactic present in the code, without any state reported by Lean.',
      'step-after-error':
        'Step located after an error: the state does not change and nothing confirms it was run.',
      stale: 'The code changed or Lean is disconnected.',
      'not-a-proof': 'An axiom is admitted by definition: there is nothing to prove.',
      'accepted-despite-neighbours':
        'Lean reports problems elsewhere in the file, but it accepts this declaration, which depends on no “sorry”.',
      'sorry-in-dependency':
        'Lean reports nothing here, but the proof relies on a “sorry” inside a declaration it uses: it is not complete.',
      'non-standard-axioms':
        'Lean accepts the declaration, but it depends on at least one axiom outside the standard library. It is only as good as that axiom.',
      'accepted-dependency': 'Lean knows this declaration, which depends on no “sorry”.',
      'dependency-uses-sorry': 'This declaration depends, directly or not, on a “sorry”.',
      'dependency-sorry-unknown':
        'The analysis had no time to determine whether this declaration depends on a “sorry”.',
      'non-standard-axiom':
        'Axiom added outside Lean’s standard library: it is admitted without proof.',
      grouping: 'Mere grouping: it has no status of its own.',
      'grouping-reservation': 'This group contains at least one declaration to look at.',
      'no-constant':
        'Lean does not keep this declaration in its environment, for example an “example”: its links are not known.',
      'file-not-checked':
        'This map only reads imports. It does not tell whether the content of the file is valid.',
      'file-unreadable': 'The file could not be read: its imports are unknown.',
      'header-error': 'Lean reports an error in the import lines of this file.',
      'imports-missing-module': 'This file imports at least one module that cannot be found.',
      'module-not-found':
        'No source and no compiled file was found for this module. A dependency may need to be installed or built.',
      'import-resolved': 'The imported module exists. An import validates nothing by itself.',
      'kernel-refused':
        'Lean’s kernel refuses this declaration although no error was reported: its check was probably bypassed.',
      'kernel-refused-dependency':
        'This declaration relies on another one that Lean’s kernel refuses.',
      'dependency-refused-by-kernel':
        'Lean’s kernel refuses this declaration, or another one it depends on.',
      'kernel-bypass-undecided':
        'Not verified: the kernel check may have been turned off (debug.skipKernelTC) and the second check by the kernel could not conclude.',
      'kernel-refused-unlocated':
        'Lean’s kernel refuses a constant of this file that has no place in the text (added by a command).',
    },
    lifecycles: {
      transformed: 'Replaced by other goals',
      closed: 'Closed',
      open: 'Open',
      admitted: 'Admitted (sorry)',
      abandoned: 'Abandoned after an error',
      unobserved: 'Solution not observed',
    },
    effects: {
      transforms: 'Replaces the goal with new goals',
      closes: 'Closes the goal',
      'no-change': 'Leaves the goals unchanged',
      unobserved: 'Effect not observed',
    },
    relations: {
      states: 'states',
      consumes: 'is handled by',
      produces: 'produces',
      'applies-to': 'is targeted by',
      contains: 'contains',
      verdict: 'has verdict',
      'used-in-statement': 'uses in the statement',
      'used-in-proof': 'uses in the proof',
      'used-in-both': 'uses (statement and proof)',
      'called-in-source': 'calls in the source (mutual block)',
      groups: 'contains',
      imports: 'imports',
    },
    provenance: {
      'lean-direct': 'Provided directly by Lean',
      'lean-computed': 'Computed from Lean data',
      pedagogical: 'Pedagogical',
      unavailable: 'Unavailable or unverified',
      'ai-proposal': 'AI proposal',
    },
    rules: {
      'reported-by-lean': 'Information returned as is by the Lean server.',
      'block-initial-goal': 'Goal reported by Lean on entering the “by” block.',
      'goal-removed-by-step':
        'This goal is in the state reported before the step and no longer in the one after.',
      'goal-added-by-step': 'This goal is only in the state reported after the step.',
      'goal-first-seen-after-step':
        'This goal appears at the start of the next step, which immediately follows this one in the same sequence.',
      'goal-first-seen-inside-step': 'This goal first appears inside this step.',
      'goal-unchanged-by-step':
        'This goal is the first one in the state before the step and is unchanged after it.',
      'step-inside-declaration':
        'Lean locates this step in the declaration, without relating it to a goal.',
      'goal-origin-unobserved':
        'Lean reports this goal, but no observed state shows which step created it. The relation only means it belongs to the declaration.',
      'diagnostics-verdict':
        'Derived from the end of file processing, Lean’s diagnostics for this version and the presence of “sorry”.',
      'environment-verdict':
        'Derived from Lean’s diagnostics for this version and the axioms read in its environment.',
      'constant-in-term':
        'This constant occurs in the statement or in the proof term built by Lean. The ones Lean generates for the proof are replaced by what they use.',
      'constants-grouped':
        'Groups the constants used by file, or by the first component of their module name.',
      'module-membership': 'Lean tells in which module this constant is declared.',
      'file-in-project':
        'File present in the project folder. Its status only comes from the header read by Lean.',
      'import-in-header':
        'Lean read this import in the header of the file, then matched it to a file the way it does to compile.',
      'imports-grouped': 'Groups the imported modules by the first component of their name.',
      'module-lookup': 'Lean read this import, but no file matches it in its search paths.',
      'constant-in-declaration':
        'Constants of the first declaration use constants of the second. Each one is matched to a declaration by the position Lean gives it.',
      'reference-in-source':
        'In a “mutual” block, the source of the first declaration calls the second: Lean’s elaborator resolved this name there. The compiled term goes through an auxiliary fixpoint and does not show it.',
      'stage-from-server': 'Deduced from the file progress and diagnostics of the Lean server.',
      'stage-from-analysis':
        'Deduced from a second reading of the file, command by command: Lean then keeps syntax errors apart from the others.',
      'stage-from-kernel':
        'Lean’s kernel was given the declaration again, with those of the file it depends on. Imported files are not checked again.',
      'stage-unobserved': 'Lean does not provide this information here.',
    },
    sources: {
      documentSymbol: 'document outline',
      semanticTokens: 'semantic tokens',
      hover: 'hover (range and documentation)',
      interactiveGoals: 'goal states (RPC)',
      diagnostics: 'diagnostics',
      fileProgress: 'file progress',
      documentText: 'text between two steps',
      leanEnvironment: 'Lean’s environment (second run on the file)',
      commandMessages: 'messages of Lean, command by command',
      kernelReplay: 'second check by the kernel',
      fileHeader: 'file headers, read by Lean',
      projectFiles: 'project folder',
    },
    checks: {
      elaboration: 'Elaboration of the declaration',
      diagnostics: 'No error reported',
      sorry: 'No “sorry” in the declaration',
      'prior-declarations': 'Earlier declarations of the file free of errors and “sorry”',
      'proof-term': 'Construction of the proof term',
      kernel: 'Kernel check',
      'transitive-axioms': 'Axioms used (#print axioms)',
    },
    outcomes: {
      confirmed: 'confirmed',
      failed: 'not met',
      pending: 'pending',
      'not-observable': 'not observable',
      'not-applicable': 'not applicable',
    },
    coverageTitle: 'What this map covers',
    coverage: {
      'files-shown':
        '{count} file shown out of {total} found in the project|{count} files shown out of {total} found in the project',
      'files-unreadable': '{count} unreadable file|{count} unreadable files',
      'files-header-error':
        '{count} file whose header Lean cannot read|{count} files whose header Lean cannot read',
      'declarations-shown':
        '{count} declaration shown out of {total}|{count} declarations shown out of {total}',
      'declarations-without-constant':
        '{count} declaration with no constant in Lean’s environment (not analysed)|{count} declarations with no constant in Lean’s environment (not analysed)',
      'kernel-accepted':
        '{count} constant out of {total} accepted by the second kernel check|{count} constants out of {total} accepted by the second kernel check',
      'kernel-refused':
        '{count} constant out of {total} refused by the kernel|{count} constants out of {total} refused by the kernel',
      'kernel-undecided':
        '{count} constant out of {total} without an answer from the kernel (undecided)|{count} constants out of {total} without an answer from the kernel (undecided)',
      'dependencies-shown':
        '{count} used constant shown out of {total}|{count} used constants shown out of {total}',
      'dependencies-sorry-unknown':
        '{count} constant for which the absence of “sorry” could not be established|{count} constants for which the absence of “sorry” could not be established',
    },
    limitations: {
      'term-proof': 'Term proof: no intermediate step is provided.',
      'goals-unavailable':
        'Structured goal states are unavailable: relations between goals and steps are not shown.',
      'tactics-truncated': 'Very long proof: only the first 200 tactics were observed.',
      'unobserved-steps': 'Some tactics have no state reported by Lean.',
      'unobserved-goal-origin':
        'The origin of some goals is not observable (for example after “case … =>”, which renames the goal).',
      'unobserved-closure': 'The solution of some goals is not observable.',
      'iterations-merged':
        'A repeated tactic (repeat, all_goals…) is shown as one step: Lean merges the states of every run, which cannot be told apart.',
      'approximate-ranges': 'Lean does not give the exact range of some undocumented tactics.',
      'dependencies-truncated': 'Very many dependencies: only the first 500 are shown.',
      'sorry-origin-unknown':
        'For some dependencies, the analysis did not determine whether they rely on “sorry”.',
      'init-hidden': 'The “Init” module, which Lean imports automatically, is not shown.',
      'files-truncated': 'Very large project: only the first 500 files are shown.',
      'libraries-hidden':
        'Elements from libraries are not shown here. The map of a declaration shows them.',
      'declarations-without-constant':
        'Lean does not keep some declarations, such as “example”: they appear without links.',
      'declarations-truncated': 'Very long file: only the first 400 declarations are shown.',
      'declarations-outside-outline':
        'The Lean server does not list the declarations of a “mutual” block: they have no detailed map. Their mutual calls appear here, read in the source by Lean’s elaborator.',
      'kernel-undecided':
        'For some declarations, the second check by the kernel could not conclude.',
      'environment-not-equivalent':
        'The second check did not run in the same environment as the Lean session (another Lean version, or Lake options not applied): what it accepts is not presented as confirmed. Restart the Lean session.',
      'project-changed-since-open':
        'A file of the project or its configuration (lakefile, lean-toolchain) changed on disk since Lean opened this file: Lean has not read its imports again. Reopen the file, or restart the Lean session, then analyse again.',
      'environment-unknown':
        'It cannot be established that the second check ran in the same environment as the Lean session (Lake options or version unreadable): what it accepts is not presented as confirmed.',
      'kernel-skipped-by-lake':
        'The lakefile turns the kernel check off (debug.skipKernelTC): only the second check by the kernel counts.',
      'kernel-libraries-trusted':
        'Constants of libraries (Lean, Mathlib…) are taken from their compiled files, without a new check by the kernel.',
      'kernel-imports-unchecked':
        'Some constants imported from the project’s other files could not be checked again by the kernel (inductive types, time limit, compiled code).',
      'kernel-project-modules-unknown':
        'Lake’s build folder was not found: every imported constant is treated as coming from a library, without a new check.',
      'kernel-refused-unlocated':
        'Lean’s kernel refuses a constant of this file that has no place in the text (added by a command): see the technical logs.',
    },
    inspector: {
      technicalDetails: 'Technical details',
      rawData: 'Raw data',
      title: 'Details',
      empty: 'Choose a node or a relation to see its content and origin.',
      code: 'Lean code',
      position: 'Position',
      showInCode: 'Show in code',
      openWorkbench: 'Open in workbench',
      signature: 'Signature',
      hypotheses: 'Hypotheses',
      noHypotheses: 'No hypothesis.',
      target: 'To prove',
      goalCase: 'Case',
      goalState: 'Goal state',
      effect: 'Effect',
      goalsCount: 'Goals: {before} before, {after} after',
      enclosing: 'Inside',
      approximateRange: 'Lean only gives the position of the keyword here.',
      diagnostics: 'Lean diagnostics',
      noDiagnostics: 'No diagnostic here.',
      leanDoc: 'Lean documentation',
      checks: 'Checks',
      relations: 'Relations',
      incoming: 'From',
      outgoing: 'To',
      provenance: 'Provenance',
      sources: 'Sources',
      version: 'Document version {version}, read at {time}',
      confidence: 'Confidence',
      from: 'From',
      to: 'To',
      limits: 'Limits of this map',
      reading: 'How to read this element',
      axioms: 'Axioms used',
      noAxioms: 'No axiom.',
      standardAxiom: 'standard',
      otherAxiom: 'outside the standard library',
      usage: 'Usage',
      declaredIn: 'Declared in',
      thisFile: 'this file',
      openFile: 'Show the declarations of this file',
      openDeclaration: 'Open the map of this element',
      importedModules: 'Imported modules',
      usedConstants: 'Constants used',
      readAt: 'Read at {time}',
    },
    confidence: {
      'formal-lean': 'Lean data',
      high: 'deterministic computation on Lean data',
      medium: 'medium',
      low: 'low',
      unverified: 'unverified',
    },
    reading: {
      theorem:
        'A theorem is a statement. Arrows lead to the goals Lean asks to prove, then to the proof steps.',
      definition: 'A definition introduces an object or a function; it states nothing to prove.',
      goal: 'A goal combines hypotheses (what is known) and a conclusion (what must be proved).',
      step: 'A step is a tactic: it closes a goal or replaces it with simpler goals.',
      validation:
        'The verdict sums up what Lean reports for this version. “Not observable” checks do happen inside Lean, but its server does not report them separately.',
      edge: 'A relation joins two elements; its origin states exactly why it is displayed.',
      dependency:
        'This element is used by the analysed declaration. Seeing it in the proof does not mean the author wrote it: tactics add some.',
      group: 'This node gathers declarations in use. Expand it to see them one by one.',
      projectFile:
        'A file gathers declarations. Arrows lead to the files and libraries it imports.',
      otherFile:
        'The declarations of this file use elements from this other file of the project. Choose an arrow to see which ones.',
      library:
        'This library does not belong to the project. Choose an arrow to see the imported modules.',
      missingModule:
        'A module is a Lean file referred to by name. As long as this one is missing, the files importing it cannot be checked.',
      declaration:
        'Arrows lead to the declarations this one uses, in its statement or in its proof.',
    },
    export: {
      title: 'Export',
      formats: {
        svg: 'Vector picture of the displayed map, to enlarge without loss.',
        png: 'Picture of the displayed map, to insert anywhere.',
        json: 'All the data of the map, folded branches included.',
      },
      privacy:
        'The file stays on this computer. It holds the code and the messages of Lean, without the path of the folder.',
      done: 'File prepared: {name}',
      reduced: 'Very large map: the picture was reduced; prefer the SVG.',
      failed: 'Export not possible in this browser.',
      stale: 'Code changed since the check: no status is confirmed.',
      notAProof:
        'Statuses reported by Lean at the time of capture. Only Lean 4 establishes that a proof is valid.',
      withAi: 'Attach the AI explanations ({count})',
      aiTitle: 'AI explanations: proposals, not checked by Lean',
      aiEarlier: 'Written for an earlier version of this element.',
    },
    ai: {
      title: 'Explanation by the AI',
      intro:
        'A plain-language explanation of this element, written by a free model. It is a proposal: it checks nothing and changes no status.',
      notConfigured:
        'Assistant not configured: enter an OpenRouter key and a free model in the Settings.',
      unavailable:
        'Available once Lean has finished checking the displayed version, for a declaration, a goal, a step, the verdict or a constant used.',
      sent: 'Sent to OpenRouter: the name of the declaration, the code of the element, its goals and hypotheses, the messages of Lean and its status. Nothing else of the project, nor the path of the folder.',
      model: 'Model: {model}.',
      explain: 'Explain this element',
      again: 'Explain again',
      busy: 'The AI is writing its explanation…',
      outdated: 'Written for an earlier version of this element: it may no longer match.',
      disclaimer:
        'AI proposal, not checked by Lean. Only Lean 4 establishes that a proof is valid.',
      writtenBy: 'Written by {model}.',
      errors: {
        AI_NOT_CONFIGURED: 'Assistant not configured.',
        AI_AUTH_FAILED: 'OpenRouter refused the key.',
        AI_RATE_LIMITED: 'Limit of the free models reached: try again later.',
        AI_REQUEST_FAILED: 'OpenRouter did not answer in time or failed: try again.',
        other: 'The explanation could not be obtained.',
      },
    },
    compare: {
      title: 'Compare with an earlier version',
      available: '{count} version kept|{count} versions kept',
      intro:
        'Each version was checked by Lean on its own. The comparison, computed by the app, shows what changed; it does not tell which one is right.',
      kept: 'The last 8 versions are kept on this computer, even after closing. Old verdicts are those of their date.',
      notKept: 'The browser refuses storage: the versions will be lost on closing.',
      forget: 'Forget this element',
      forgetAll: 'Forget all elements',
      choose: 'Earlier version',
      option: '{time} · {status}',
      waiting: 'Waiting for Lean on the displayed version.',
      verdict: 'Verdict',
      statementChanged: 'The statement changed.',
      statementSame: 'The statement is the same.',
      code: 'Code',
      lines: { same: 'unchanged', added: 'added', removed: 'removed' },
      stagesSame: 'No stage changed.',
      steps: 'Proof steps',
      goals: 'Goals',
      dependencies: 'Dependencies',
      axioms: 'Axioms',
      kinds: { added: 'Added:', removed: 'Removed:', status: 'Status changed:' },
      noChange: 'No change ({count} identical).',
      unchanged: '{count} others identical.',
      notAnalysed:
        'Not comparable: the dependencies of both versions must be analysed, within the display limit.',
      provenance:
        'Provenance: computed from Lean data. Elements are matched by their text, in order; the internal identifiers of Lean change at each check.',
    },
    search: {
      label: 'Search the map',
      placeholder: 'Name, goal, tactic…',
      filters: 'Filters',
      filtersActive: 'Filters ({count})',
      hint: 'Elements outside the criteria are dimmed, never removed. A line without a choice accepts everything.',
      family: 'Elements',
      families: {
        declaration: 'Declarations',
        goal: 'Goals',
        step: 'Steps',
        validation: 'Verdict',
        dependency: 'Dependencies',
        group: 'Files and modules',
      },
      count: 'Results: {count}',
      position: 'Result {index} of {count}',
      none: 'No result',
      next: 'Next result',
      previous: 'Previous result',
      clear: 'Clear the search and the filters',
      dimmed: 'Outside the search',
    },
    legend: {
      title: 'Legend',
      statuses: 'Statuses',
      provenance: 'Provenance',
      relations: 'Relations',
      unusedHere: 'not used in this map',
    },
    usages: {
      statement: 'In the statement',
      proof: 'In the proof',
      both: 'In the statement and in the proof',
    },
    constantKinds: {
      theorem: 'Theorem',
      def: 'Definition',
      axiom: 'Axiom',
      inductive: 'Inductive type',
      constructor: 'Constructor',
      recursor: 'Recursor',
      opaque: 'Opaque constant',
      quotient: 'Quotient',
      unknown: 'Constant',
    },
    dependencies: {
      title: 'Dependencies and axioms',
      intro:
        'Shows what the statement and the proof use, detects hidden “sorry” and has the kernel check the proof again. Lean reads the file again: a few seconds, more with Mathlib.',
      analyse: 'Analyse dependencies',
      cancel: 'Cancel',
      running: 'Lean is analysing the dependencies…',
      runningLong: 'Still running: loading Mathlib for the first time can be slow.',
      done: '{count} direct dependencies, grouped by file and library.',
      sorry: 'The proof relies on a “sorry”.',
      clean: 'No “sorry” and no added axiom.',
      refused: 'Lean’s kernel refuses the proof of “{name}”.',
      noConstant:
        'The stages are known, but not the dependencies: Lean does not keep this declaration in its environment.',
      axioms: 'Axioms outside the standard library: {names}.',
      waiting: 'Available once Lean has finished checking this version.',
      failed: 'Analysis impossible. The map only shows the answers of the Lean server.',
      errors: {
        ANALYSIS_BUSY: 'Another analysis is already running. Try again once it is finished.',
        ANALYSIS_TIMEOUT: 'The analysis exceeded its time limit and was stopped.',
        DEPENDENCIES_UNSUPPORTED:
          'This Lean version or this project is not supported by the analysis.',
        DEPENDENCIES_MISMATCH:
          'The second check does not give the same errors as the Lean server, for example because of project options. The result is discarded.',
        HEADER_FAILED: 'Lean could not read the header of the file or load an import.',
        PROJECT_NOT_TRUSTED: 'The project must be approved before any analysis.',
        ELABORATION_PENDING: 'Lean is still checking this file. Try again in a moment.',
        STALE_DOCUMENT: 'The code changed during the analysis. Run it again.',
        FILE_NOT_FOUND: 'The file was deleted or renamed.',
      },
    },
    stages: {
      title: 'Validation stages',
      order:
        'Simplified order: Lean processes the file command by command and resolves names during elaboration.',
      open: 'Choose a stage to see its explanation and the messages of Lean.',
      labels: {
        reading: 'Reading and imports',
        parsing: 'Parsing',
        resolution: 'Name resolution',
        elaboration: 'Elaboration',
        term: 'Term',
        kernel: 'Kernel',
        diagnostics: 'Diagnostics',
      },
      help: {
        reading:
          'Lean reads the header of the file and loads the imported modules. Without them, it processes no declaration.',
        parsing:
          'Lean splits the text into commands following its grammar. It checks the form, not the meaning yet.',
        resolution:
          'Lean looks up what each name stands for: a hypothesis, a definition of the file or a theorem of a library.',
        elaboration:
          'Lean runs the tactics, checks the types and fills in what is implicit, to build a term.',
        term: 'A proof results in a complete term. A “sorry” leaves a hole in it.',
        kernel:
          'The kernel is the small program that checks the final term. It is what guarantees the proof, not the tactics.',
        diagnostics: 'These are the messages Lean publishes for this declaration.',
      },
      outcomes: {
        confirmed: 'confirmed',
        pending: 'in progress',
        failed: 'failed',
        'not-observable': 'not observable',
        'not-applicable': 'not applicable',
      },
      reasons: {
        'imports-loaded': 'Lean loaded the imports and listed this declaration.',
        'header-failed':
          'Lean could not read the header of the file or load an import. It processed no declaration.',
        'stopped-before': 'Lean stopped at the header of the file, before this stage.',
        elaborating: 'Lean is still checking the file.',
        'no-error-reported': 'Lean finished checking this version without reporting an error here.',
        'errors-reported': 'Lean reports at least one error.',
        'needs-analysis': 'The Lean server does not tell. “Analyse dependencies” finds it out.',
        'origin-needs-analysis':
          'Lean reports an error here or right after, without telling which stage it comes from. “Analyse dependencies” finds it out.',
        analysing: 'The analysis is running.',
        'not-located': 'The analysis did not find the command of this declaration.',
        parsed: 'Lean read the whole declaration without a syntax error.',
        'syntax-errors': 'The text does not follow Lean’s grammar.',
        'partial-syntax':
          'Because of the syntax error, Lean went on with an incomplete text and may keep later errors silent.',
        'names-resolved': 'Lean left no name unknown.',
        'unknown-names': 'Lean does not find at least one name.',
        'names-after-error':
          'Lean reported no unknown name, but another error may have stopped it before it looked up every name.',
        'names-not-marked':
          'This Lean version does not tell an unknown name from other errors. Read the messages of the elaboration.',
        elaborated: 'Lean elaborated the declaration without an error.',
        'elaboration-errors': 'Lean reports at least one error during elaboration.',
        'elaboration-unknown-names':
          'At least one name is unknown: see the “Name resolution” stage.',
        'term-complete': 'Lean recorded a complete term, without “sorry”.',
        'term-with-hole':
          'The term has a hole: a “sorry” written in the code, or added by Lean after an error.',
        'no-body': 'This declaration has no term, for example an axiom or an inductive type.',
        'no-term-after-error': 'Because of the error, Lean recorded no term.',
        'no-constant':
          'Lean does not keep this declaration in its environment, for example an “example”.',
        'kernel-accepted':
          'The kernel accepts the declaration and all those of the file it depends on.',
        'kernel-refused': 'The kernel refuses this declaration. Its check was probably bypassed.',
        'kernel-refused-dependency':
          'The kernel refuses “{name}”, which this declaration depends on.',
        'kernel-undecided':
          'The second check could not conclude, for example because the proof runs compiled code.',
        'incomplete-proof':
          'The proof relies on a “sorry”. The kernel accepts such a term, but this proves nothing.',
        stale: 'The code changed: this stage is no longer confirmed.',
      },
      messages: 'Messages of Lean',
      line: 'line {line}',
    },
    levels: {
      label: 'Map level',
      project: 'Project',
      file: 'File',
      element: 'Element',
    },
    projectMap: {
      title: 'Project files',
      intro: 'Shows the Lean files of the project and their imports.',
      load: 'Read imports',
      reload: 'Read imports again',
      cancel: 'Cancel',
      running: 'Lean is reading the imports of the files…',
      done: '{count} files. Choose a file to see its declarations.',
      missing: 'At least one imported module cannot be found.',
      failed: 'Imports could not be read.',
      empty: 'No Lean file',
      emptyHint: 'This project contains no Lean file.',
    },
    fileMap: {
      title: 'Declarations of the file',
      intro:
        'Shows which declarations use one another. Lean checks the file a second time: a few seconds, more with Mathlib.',
      load: 'Analyse the file',
      reload: 'Analyse again',
      cancel: 'Cancel',
      running: 'Lean is analysing the file…',
      done: '{count} declarations. Choose one to open its map.',
      outdated: 'The code has changed since the analysis.',
      failed: 'Analysis impossible.',
      noFile: 'No file chosen',
      noFileHint: 'Choose a Lean file in the list or on the project map.',
    },
    source: {
      title: 'Source code',
      hint: 'Edits stay in memory and are sent to Lean automatically after a short pause.',
      unsaved: 'Not saved to disk',
    },
  },
};

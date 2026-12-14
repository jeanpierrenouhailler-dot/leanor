export type SupportedLocale = 'fr' | 'en';

export interface TranslationDictionary {
  appName: string;
  phaseLabel: string;
  nav: {
    welcome: string;
    workbench: string;
    architecture: string;
    settings: string;
  };
  actions: {
    connectLean: string;
    disconnectLean: string;
    recheckEnvironment: string;
    openDemoProject: string;
    closeProject: string;
    syncDocument: string;
    resetDocument: string;
    queryProofState: string;
    saveSettings: string;
    cancel: string;
    close: string;
  };
  connectionStates: {
    starting: string;
    not_installed: string;
    unavailable: string;
    ready: string;
    connecting: string;
    connected: string;
    disconnecting: string;
    error: string;
  };
  projectStates: {
    open: string;
    closed: string;
  };
  welcome: {
    headline: string;
    subtitle: string;
    authorityRuleTitle: string;
    authorityRuleBody: string;
    environmentSummaryTitle: string;
    capabilitiesTitle: string;
    capabilityItems: readonly string[];
    startButton: string;
  };
  panels: {
    projectAndFiles: string;
    leanEditor: string;
    proofInformation: string;
    engineConnection: string;
    diagnostics: string;
    verificationResult: string;
    technicalLogs: string;
  };
  project: {
    noProjectTitle: string;
    noProjectDescription: string;
    isolatedDemoBadge: string;
    toolchainLabel: string;
    mathlibLabel: string;
    mathlibPresent: string;
    mathlibAbsent: string;
    filesHeading: string;
    readOnlyNote: string;
  };
  editor: {
    staticExampleTitle: string;
    staticExampleNotice: string;
    cursorLabel: string;
    versionLabel: string;
    unsavedChanges: string;
    synced: string;
    noFileSelected: string;
  };
  proof: {
    authorityBannerLean: string;
    authorityBannerStatic: string;
    unknownOrUnavailable: string;
    unknownDescription: string;
    goalsHeading: string;
    hypothesesHeading: string;
    targetHeading: string;
    termGoalHeading: string;
    noGoalsRemaining: string;
    originLabel: string;
    originValues: {
      'lean-lsp': string;
      'lean-rpc': string;
      'lean-cli': string;
      'app-derived': string;
      'static-example': string;
      pedagogical: string;
      'ai-proposal': string;
    };
    staticIllustrationTitle: string;
    staticIllustrationNote: string;
    inspectingSubexpr: string;
    subexprTypeLabel: string;
    subexprExplicitLabel: string;
    subexprDocLabel: string;
    subexprUnavailable: string;
    clickToInspectHint: string;
  };
  outline: {
    heading: string;
    emptyConnected: string;
    emptyDisconnected: string;
    analyzeTheorem: string;
  };
  verification: {
    verified_by_lean: string;
    failed_in_lean: string;
    checking: string;
    not_verified: string;
    engine_unavailable: string;
    unknown: string;
    authorityLabel: string;
    authorityLean4: string;
    authorityNone: string;
  };
  diagnostics: {
    emptyConnected: string;
    emptyDisconnected: string;
    lineCol: string;
    severity: {
      error: string;
      warning: string;
      information: string;
      hint: string;
    };
  };
  logs: {
    empty: string;
  };
  settings: {
    title: string;
    description: string;
    languageLabel: string;
    themeLabel: string;
    themeLight: string;
    themeDark: string;
    bridgeUrlLabel: string;
    securityNote: string;
    aiSectionTitle: string;
    aiSectionDescription: string;
    aiStatusLabel: string;
    aiConfigured: string;
    aiNotConfigured: string;
    aiKeyLabel: string;
    aiKeyPlaceholder: string;
    aiModelLabel: string;
    aiModelDefault: string;
    aiSave: string;
    aiSaved: string;
    aiSaveError: string;
    aiKeyNote: string;
    aiInvalidModel: string;
  };
  architecture: {
    title: string;
    subtitle: string;
    spikeSummaryTitle: string;
    spikeSummaryBody: string;
    accessibleDataTitle: string;
    unavailableDataTitle: string;
    recommendationTitle: string;
    recommendationBody: string;
  };
  ai: {
    panelTitle: string;
    panelDescription: string;
    explainButton: string;
    busy: string;
    notConfigured: string;
    errorPrefix: string;
    disclaimerTitle: string;
    disclaimerBody: string;
    empty: string;
    modelLabel: string;
  };
  visualizer: {
    tabLabel: string;
    stateTabLabel: string;
    title: string;
    extractTimeline: string;
    showStaticShowcase: string;
    hideStaticShowcase: string;
    staticShowcaseTitle: string;
    staticShowcaseNotice: string;
    stepLabel: string;
    prevStep: string;
    nextStep: string;
    play: string;
    pause: string;
    reset: string;
    goalsBefore: string;
    goalsAfter: string;
    hypothesisFlow: string;
    noHypotheses: string;
    unavailableTitle: string;
    unavailableBody: string;
    viewModeTimeline: string;
    viewModeTree: string;
    showBranchingShowcase: string;
    addedHyps: string;
    removedHyps: string;
    branchSplitLabel: string;
    closedGoalLabel: string;
    openGoalsCount: string;
    treeUnavailable: string;
    mvarBranchesHeading: string;
    mvarBranchOpen: string;
    mvarBranchClosed: string;
    mvarIdLabel: string;
    dependenciesHeading: string;
    noDependencies: string;
    moduleLabel: string;
    spawnedLabel: string;
    closedBranchLabel: string;
    branchClosedPrefix: string;
    branchGoalMissing: string;
    branchFocusLabel: string;
    clearBranchSelection: string;
    stepsLabel: string;
    signatureLabel: string;
    unresolvedDependency: string;
  };
  workspaceTrust: {
    modalTitle: string;
    modalDescription: string;
    projectPathLabel: string;
    warningTitle: string;
    warningBody: string;
    approveButton: string;
    trustedBadgeDemo: string;
    trustedBadgeUser: string;
    untrustedBadge: string;
    inspectExternalButton: string;
    externalPathPlaceholder: string;
  };
  onboarding: {
    startButton: string;
    stepOf: string;
    next: string;
    previous: string;
    skip: string;
    finish: string;
    welcomeTitle: string;
    welcomeBody: string;
    connectTitle: string;
    connectBody: string;
    connectBodyConnected: string;
    demoTitle: string;
    demoBody: string;
    demoBodyOpen: string;
    declarationsTitle: string;
    declarationsBody: string;
    proofStateTitle: string;
    proofStateBody: string;
    subexprTitle: string;
    subexprBody: string;
    graphTitle: string;
    graphBody: string;
    aiSettingsTitle: string;
    aiSettingsBody: string;
    aiSettingsBodyConfigured: string;
    aiAssistantTitle: string;
    aiAssistantBody: string;
    positionTipTitle: string;
    positionTipBody: string;
    doneTitle: string;
    doneBody: string;
    autoDemo: string;
    autoDemoStop: string;
    autoDemoHint: string;
  };
}

export const translations: Record<SupportedLocale, TranslationDictionary> = {
  fr: {
    appName: 'Lean Visual Lab',
    phaseLabel: 'Phase 3 · Dépendances réelles & arbre par mvarId',
    nav: {
      welcome: 'Accueil',
      workbench: 'Espace de travail',
      architecture: 'Faisabilité & Protocole',
      settings: 'Paramètres',
    },
    actions: {
      connectLean: 'Connecter Lean',
      disconnectLean: 'Déconnecter',
      recheckEnvironment: 'Vérifier environnement',
      openDemoProject: 'Ouvrir le projet de démonstration',
      closeProject: 'Fermer le projet',
      syncDocument: 'Synchroniser avec Lean',
      resetDocument: 'Réinitialiser le fichier',
      queryProofState: 'Interroger état de preuve',
      saveSettings: 'Appliquer',
      cancel: 'Annuler',
      close: 'Fermer',
    },
    connectionStates: {
      starting: 'Démarrage du service…',
      not_installed: 'Service Lean non installé',
      unavailable: 'Service indisponible',
      ready: 'Prêt · Aucune session active',
      connecting: 'Connexion en cours',
      connected: 'Connecté à Lean 4',
      disconnecting: 'Déconnexion en cours',
      error: 'Erreur de connexion',
    },
    projectStates: {
      open: 'Projet ouvert',
      closed: 'Projet non ouvert',
    },
    welcome: {
      headline: 'Fondation vérifiable pour l’exploration graphique des preuves Lean 4',
      subtitle:
        'Atelier reliant un environnement Lean 4 réel, le protocole LSP et un modèle de données strict séparant l’autorité formelle des annotations pédagogiques — des fondations de la phase 0 jusqu’à l’arbre de preuve par mvarId et l’assistant IA.',
      authorityRuleTitle: 'Règle d’autorité formelle',
      authorityRuleBody:
        'Lean 4 demeure le seul moteur autorisé à confirmer la validité d’une preuve. En l’absence de moteur connecté, aucune vérification formelle n’est simulée et les illustrations restent explicitement marquées « Exemple statique ».',
      environmentSummaryTitle: 'État réel de l’environnement détecté',
      capabilitiesTitle: 'Fondations posées en phase 0 — toujours actives',
      capabilityItems: [
        'Détection réelle des binaires elan, lean et lake sans modification des projets existants.',
        'Pont local sécurisé (boucle locale uniquement, jeton de session éphémère, confinement des chemins).',
        'Communication LSP JSON-RPC avec synchronisation de documents et diagnostics réels.',
        'Validation de faisabilité pour l’extraction des objectifs via $/lean/plainGoal et Lean RPC.',
      ],
      startButton: 'Ouvrir l’espace de travail',
    },
    panels: {
      projectAndFiles: 'Projet & Fichiers',
      leanEditor: 'Code Lean de démonstration',
      proofInformation: 'État de preuve',
      engineConnection: 'Service Lean',
      diagnostics: 'Diagnostics',
      verificationResult: 'Résultat de vérification',
      technicalLogs: 'Journaux techniques',
    },
    project: {
      noProjectTitle: 'Aucun projet Lean ouvert',
      noProjectDescription:
        'Ouvrez le projet de démonstration isolé pour inspecter les fichiers Lean et tester la session LSP sans modifier vos projets personnels.',
      isolatedDemoBadge: 'Projet de démonstration isolé',
      toolchainLabel: 'Chaîne d’outils',
      mathlibLabel: 'Mathlib',
      mathlibPresent: 'Détectée',
      mathlibAbsent: 'Absente (projet minimal)',
      filesHeading: 'Fichiers du projet',
      readOnlyNote:
        'Ouverture non destructive : aucun fichier source utilisateur n’est altéré automatiquement.',
    },
    editor: {
      staticExampleTitle: 'Exemple statique — Hors connexion moteur Lean',
      staticExampleNotice:
        'Ce code provient du projet de démonstration sur disque. Sans session Lean active, aucune compilation ni preuve formelle n’est exécutée.',
      cursorLabel: 'Curseur',
      versionLabel: 'Version',
      unsavedChanges: 'Modifié localement',
      synced: 'Synchronisé LSP',
      noFileSelected: 'Sélectionnez un fichier Lean dans le panneau de gauche.',
    },
    proof: {
      authorityBannerLean: 'Source formelle : réponse directe du serveur Lean 4',
      authorityBannerStatic: 'Exemple statique — Non vérifié par Lean 4',
      unknownOrUnavailable: 'Inconnu / Non disponible',
      unknownDescription:
        'Aucune donnée d’état de preuve n’a été reçue du serveur Lean 4 pour cette position. L’application ne reconstitue jamais les objectifs par analyse syntaxique locale.',
      goalsHeading: 'Objectifs courants',
      hypothesesHeading: 'Hypothèses',
      targetHeading: 'But à démontrer',
      termGoalHeading: 'But de terme',
      noGoalsRemaining: 'Aucun objectif restant signalé par Lean.',
      originLabel: 'Origine',
      originValues: {
        'lean-lsp': 'Lean LSP',
        'lean-rpc': 'Lean RPC / InfoView',
        'lean-cli': 'Lean CLI',
        'app-derived': 'Dérivé par l’application',
        'static-example': 'Exemple statique',
        pedagogical: 'Note pédagogique',
        'ai-proposal': 'Proposition IA',
      },
      staticIllustrationTitle: 'Exemple statique d’annotation pédagogique',
      staticIllustrationNote:
        'Illustration statique non exécutée par Lean. Ne constitue pas une confirmation formelle.',
      inspectingSubexpr: 'Inspection de sous-expression',
      subexprTypeLabel: 'Type',
      subexprExplicitLabel: 'Forme explicite',
      subexprDocLabel: 'Documentation',
      subexprUnavailable: 'Aucune information Lean RPC ou de survol disponible pour ce terme.',
      clickToInspectHint:
        'Cliquez sur une sous-expression interactive pour inspecter son type via Lean',
    },
    outline: {
      heading: 'Déclarations du fichier',
      emptyConnected:
        'Aucun symbole renvoyé par Lean pour ce fichier : le LSP indexe peut-être encore, ou le fichier n’expose aucune déclaration (voir Phase0Demo/Basic.lean).',
      emptyDisconnected: 'Connectez Lean 4 pour charger les déclarations (documentSymbol).',
      analyzeTheorem: 'Analyser ce théorème',
    },
    verification: {
      verified_by_lean: 'Vérifié par Lean 4 (0 erreur)',
      failed_in_lean: 'Échec signalé par Lean 4',
      checking: 'Vérification Lean en cours',
      not_verified: 'Non vérifié',
      engine_unavailable: 'Moteur Lean indisponible — Non vérifié',
      unknown: 'Statut inconnu',
      authorityLabel: 'Autorité',
      authorityLean4: 'Moteur Lean 4',
      authorityNone: 'Aucune autorité formelle',
    },
    diagnostics: {
      emptyConnected: 'Aucun diagnostic remonté par Lean 4 pour la version actuelle du document.',
      emptyDisconnected: 'Connectez le service Lean 4 pour recevoir les diagnostics LSP réels.',
      lineCol: 'Ligne · Col',
      severity: {
        error: 'Erreur',
        warning: 'Avertissement',
        information: 'Information',
        hint: 'Indice',
      },
    },
    logs: {
      empty: 'Aucun événement technique enregistré pour cette session.',
    },
    settings: {
      title: 'Paramètres de l’espace de travail',
      description: 'Configuration de l’interface, de la langue et de la liaison locale sécurisée.',
      languageLabel: 'Langue de l’interface',
      themeLabel: 'Apparence',
      themeLight: 'Mode clair',
      themeDark: 'Mode sombre',
      bridgeUrlLabel: 'Point d’accès local Lean Bridge',
      securityNote:
        'Le service Lean Bridge n’accepte que les requêtes locales authentifiées par jeton éphémère en mémoire et rejette toute origine externe.',
      aiSectionTitle: 'Assistant pédagogique (IA OpenRouter)',
      aiSectionDescription:
        'Modèles gratuits OpenRouter uniquement (ids « :free »). L’IA explique les étapes de preuve ; elle ne vérifie jamais rien — Lean 4 reste la seule autorité formelle.',
      aiStatusLabel: 'État',
      aiConfigured: 'Configuré',
      aiNotConfigured: 'Non configuré',
      aiKeyLabel: 'Clé API OpenRouter',
      aiKeyPlaceholder: 'sk-or-…',
      aiModelLabel: 'Modèle gratuit',
      aiModelDefault: '— Choisir un modèle gratuit —',
      aiSave: 'Enregistrer la configuration IA',
      aiSaved: 'Configuration IA enregistrée (mémoire du bridge uniquement).',
      aiSaveError: 'Échec de l’enregistrement de la configuration IA.',
      aiKeyNote:
        'La clé reste en mémoire du bridge local et n’est jamais écrite sur disque ni renvoyée par l’API.',
      aiInvalidModel: 'Sélectionnez un modèle gratuit valide.',
    },
    architecture: {
      title: 'Validation de faisabilité : états de preuve Lean 4',
      subtitle:
        'Synthèse technique de l’étude LSP, InfoView, UserWidgets et ProofWidgets4 documentée dans docs/architecture/LEAN_PROOF_STATE_SPIKE.md.',
      spikeSummaryTitle: 'Constat principal sur le protocole',
      spikeSummaryBody:
        'Le protocole LSP standard fournit uniquement les diagnostics (textDocument/publishDiagnostics). Les objectifs et hypothèses nécessitent les extensions spécifiques de Lean 4 : $/lean/plainGoal (texte), $/lean/plainTermGoal, et le canal $/lean/rpc/connect + $/lean/rpc/call (Lean.Widget.getInteractiveGoals) pour les structures typées et interactives.',
      accessibleDataTitle: 'Données accessibles via Lean 4',
      unavailableDataTitle: 'Limites et données non directement exposées',
      recommendationTitle: 'Recommandation retenue pour la phase 1',
      recommendationBody:
        'Utiliser $/lean/rpc/call (Lean.Widget.getInteractiveGoals) comme source structurée principale avec repli explicite sur $/lean/plainGoal, sans jamais parser le code Lean côté client pour deviner l’état des tactiques.',
    },
    ai: {
      panelTitle: 'Assistant pédagogique (IA)',
      panelDescription:
        'Explication pédagogique générée par un modèle gratuit OpenRouter à partir des données Lean réellement renvoyées.',
      explainButton: 'Expliquer avec l’IA',
      busy: 'L’IA rédige son explication…',
      notConfigured:
        'Assistant IA non configuré : renseignez une clé API OpenRouter et un modèle gratuit dans les Paramètres.',
      errorPrefix: 'Échec de la requête IA',
      disclaimerTitle: 'Proposition IA — jamais une confirmation formelle',
      disclaimerBody:
        'Ce texte est généré par un modèle de langage (origine ai-proposal, isFormalProof: false). Seul le moteur Lean 4 confirme la validité d’une preuve.',
      empty: 'Aucune explication IA demandée pour l’instant.',
      modelLabel: 'Modèle',
    },
    visualizer: {
      tabLabel: 'Graphe de preuve',
      stateTabLabel: 'État courant',
      title: 'Explorateur interactif des étapes de preuve',
      extractTimeline: 'Analyser la chronologie (Lean)',
      showStaticShowcase: 'Explorer l’exemple statique (implication_demo)',
      hideStaticShowcase: 'Masquer l’exemple statique',
      staticShowcaseTitle: 'Exemple statique — Parcours pédagogique interactif',
      staticShowcaseNotice:
        'Illustration statique non exécutée par Lean 4. Permet d’explorer la progression des tactiques hors connexion sans jamais constituer une preuve formelle.',
      stepLabel: 'Étape',
      prevStep: 'Précédent',
      nextStep: 'Suivant',
      play: 'Lecture',
      pause: 'Pause',
      reset: 'Début',
      goalsBefore: 'Buts avant',
      goalsAfter: 'Buts après',
      hypothesisFlow: 'Flux hypothèses → but',
      noHypotheses: 'Aucune hypothèse locale à cette étape.',
      unavailableTitle: 'Chronologie de preuve non disponible',
      unavailableBody:
        'Connectez un moteur Lean 4 pour interroger les états réels ligne par ligne via Lean RPC, ou ouvrez l’illustration statique ci-dessous.',
      viewModeTimeline: 'Chronologie',
      viewModeTree: 'Arbre de preuve',
      showBranchingShowcase: 'Exemple avec branchement (conj_branching_demo)',
      addedHyps: 'Hypothèses ajoutées',
      removedHyps: 'Hypothèses consommées',
      branchSplitLabel: 'Branchement',
      closedGoalLabel: 'Branche fermée',
      openGoalsCount: 'but(s)',
      treeUnavailable: 'Aucun graphe disponible pour cette chronologie.',
      mvarBranchesHeading: 'Branches de sous-buts (mvarId / case)',
      mvarBranchOpen: 'Ouvert',
      mvarBranchClosed: 'Fermé',
      mvarIdLabel: 'mvarId',
      dependenciesHeading: 'Dépendances Lean résolues',
      noDependencies: 'Aucune dépendance externe résolue sur ces étapes tactiques.',
      moduleLabel: 'Module',
      spawnedLabel: 'Créé',
      closedBranchLabel: 'Résolu',
      branchClosedPrefix: 'but fermé à l’étape',
      branchGoalMissing: 'but absent de l’instantané de cette étape (branche non focalisée).',
      branchFocusLabel: 'But de la branche sélectionnée',
      clearBranchSelection: 'Désélectionner la branche',
      stepsLabel: 'Étapes',
      signatureLabel: 'Signature Lean',
      unresolvedDependency: 'Non résolu (échec LSP)',
    },
    workspaceTrust: {
      modalTitle: 'Approbation de confiance du projet (Workspace Trust)',
      modalDescription:
        'L’ouverture d’un projet Lean externe avec Lake/Lean peut exécuter des macros et du code d’élaboration défini dans lakefile.lean ou les sources.',
      projectPathLabel: 'Chemin du projet inspecté',
      warningTitle: 'Vérifiez la provenance du projet avant l’exécution Lean',
      warningBody:
        'Approuvez uniquement les dossiers dont vous maîtrisez l’origine. En l’absence d’approbation, le projet reste en lecture seule et le serveur Lean ne sera pas lancé.',
      approveButton: 'Approuver et autoriser Lean',
      trustedBadgeDemo: 'Démonstration isolée approuvée',
      trustedBadgeUser: 'Projet approuvé par l’utilisateur',
      untrustedBadge: 'Non approuvé (lecture seule)',
      inspectExternalButton: 'Inspecter un dossier autorisé',
      externalPathPlaceholder: 'Chemin dans LEAN_WORKSPACE_ROOT',
    },
    onboarding: {
      startButton: 'Visite guidée',
      stepOf: 'Étape',
      next: 'Suivant',
      previous: 'Précédent',
      skip: 'Passer',
      finish: 'Terminer',
      welcomeTitle: 'Bienvenue dans Lean Visual Lab',
      welcomeBody:
        'Architecture en couches : cette interface parle au Lean Bridge local (port 43120), qui pilote le vrai moteur Lean 4 via le protocole LSP. Cette visite vous guide à travers les parcours validés.',
      connectTitle: 'Connecter le moteur Lean',
      connectBody:
        'Ce bouton démarre une session LSP réelle (lake env lean --server). La barre de statut passera à « Connecté à Lean 4 » avec la version du compilateur détecté.',
      connectBodyConnected:
        'Le moteur est connecté : la barre de statut affiche la version réelle de Lean. Le cycle de vie LSP (keepAlive, fileProgress) est actif.',
      demoTitle: 'Ouvrir le projet de démonstration',
      demoBody:
        "Le projet démo est pré-approuvé (Workspace Trust) : Lean ne démarre que sur des dossiers de confiance. Son ouverture n'altère aucun fichier utilisateur.",
      demoBodyOpen:
        'Le projet démo est ouvert (badge « Démonstration isolée approuvée »). Vous pouvez parcourir ses fichiers dans le panneau de gauche.',
      declarationsTitle: 'Déclarations du fichier',
      declarationsBody:
        "Les théorèmes du document sont extraits du vrai LSP (getDocumentSymbols). Cliquez sur l'un d'eux : la chronologie de preuve affichée ne couvrira que ce théorème.",
      proofStateTitle: 'État de preuve',
      proofStateBody:
        'Ce panneau interroge Lean à la position du curseur : buts, hypothèses, cible — jamais reconstruits par une analyse syntaxique locale. Autorité : moteur Lean 4.',
      subexprTitle: 'Inspection de sous-expression',
      subexprBody:
        'Dans « État courant », cliquez sur un terme souligné (par ex. hP) : une fiche affiche son type, sa forme explicite ou sa documentation, renvoyés par Lean RPC / hover.',
      graphTitle: 'Graphe de preuve',
      graphBody:
        "L'onglet « Graphe de preuve » montre l'arbre : un nœud par tactic, les hypothèses ajoutées (+hP, +hQ) et le statut fermé du nœud final. Les branches de sous-buts (mvarId) sont cliquables : le visualiseur n'affiche plus que le but de la branche choisie, l'éditeur sélectionne la ligne de tactic correspondante.",
      aiSettingsTitle: 'Configurer l’assistant IA (OpenRouter)',
      aiSettingsBody:
        "Ouvrez les Paramètres (icône engrenage), section « Assistant pédagogique » : collez votre clé OpenRouter et choisissez un modèle gratuit (suffixe :free). La clé reste en mémoire du bridge local : jamais écrite sur disque, jamais renvoyée par l'API.",
      aiSettingsBodyConfigured:
        "L'IA est configurée : une clé OpenRouter et un modèle gratuit sont actifs (section « Assistant pédagogique » des Paramètres). La clé reste en mémoire du bridge local : jamais écrite sur disque, jamais renvoyée par l'API.",
      aiAssistantTitle: 'Assistant pédagogique (IA)',
      aiAssistantBody:
        "Dans l'atelier, le panneau IA envoie le but et la ligne de tactique courante — tels que Lean les a renvoyés — à un modèle gratuit OpenRouter. La proposition s'affiche toujours avec l'avertissement « jamais une confirmation formelle » : l'autorité reste le moteur Lean 4.",
      positionTipTitle: 'Le piège des positions',
      positionTipBody:
        "Sémantique Lean : une position en début de ligne de tactic capture l'état AVANT la tactic ; en fin de ligne, l'état APRÈS. L'application utilise la fin de ligne — c'est pourquoi le nœud final apparaît « closed ».",
      doneTitle: 'Vous savez tout',
      doneBody:
        'Bonus : passez en mode Edit, introduisez une faute et synchronisez — les diagnostics réels remontent en direct. Le rapport complet est dans docs/reports/.',
      autoDemo: 'Démo automatique',
      autoDemoStop: 'Arrêter la démo',
      autoDemoHint:
        "L'application effectue elle-même chaque action à un rythme lent — suivez le curseur agrandi.",
    },
  },
  en: {
    appName: 'Lean Visual Lab',
    phaseLabel: 'Phase 3 · Real Dependencies & mvarId Proof Tree',
    nav: {
      welcome: 'Welcome',
      workbench: 'Workbench',
      architecture: 'Feasibility & Protocol',
      settings: 'Settings',
    },
    actions: {
      connectLean: 'Connect Lean',
      disconnectLean: 'Disconnect',
      recheckEnvironment: 'Check environment',
      openDemoProject: 'Open Demo Project',
      closeProject: 'Close Project',
      syncDocument: 'Sync with Lean',
      resetDocument: 'Reset file',
      queryProofState: 'Query proof state',
      saveSettings: 'Apply',
      cancel: 'Cancel',
      close: 'Close',
    },
    connectionStates: {
      starting: 'Starting service…',
      not_installed: 'Lean not installed',
      unavailable: 'Service unavailable',
      ready: 'Ready · No active session',
      connecting: 'Connecting',
      connected: 'Connected to Lean 4',
      disconnecting: 'Disconnecting',
      error: 'Connection error',
    },
    projectStates: {
      open: 'Project open',
      closed: 'No project open',
    },
    welcome: {
      headline: 'Verifiable foundation for visual exploration of Lean 4 formal proofs',
      subtitle:
        'A workbench connecting a real Lean 4 toolchain, the LSP JSON-RPC protocol, and a strict data model separating formal engine authority from pedagogical notes — from the phase 0 foundations to the mvarId proof tree and AI assistant.',
      authorityRuleTitle: 'Formal Authority Rule',
      authorityRuleBody:
        'Lean 4 remains the sole authority allowed to confirm proof validity. When no engine is connected, formal verification is never simulated and sample data is explicitly labeled "Static example".',
      environmentSummaryTitle: 'Detected Local Environment Status',
      capabilitiesTitle: 'Foundations laid in phase 0 — still active',
      capabilityItems: [
        'Real detection of elan, lean, and lake binaries without modifying existing user projects.',
        'Security-hardened local bridge (loopback-only default, ephemeral session token, strict path confinement).',
        'Standard LSP JSON-RPC synchronization with real document diagnostics.',
        'Technical feasibility spike for goal extraction via $/lean/plainGoal and Lean RPC.',
      ],
      startButton: 'Open Workbench',
    },
    panels: {
      projectAndFiles: 'Project & Files',
      leanEditor: 'Demo Lean Code',
      proofInformation: 'Proof State',
      engineConnection: 'Lean Service',
      diagnostics: 'Diagnostics',
      verificationResult: 'Verification Result',
      technicalLogs: 'Technical Logs',
    },
    project: {
      noProjectTitle: 'No Lean project open',
      noProjectDescription:
        'Open the isolated demonstration project to inspect Lean source files and test LSP communication without modifying personal projects.',
      isolatedDemoBadge: 'Isolated demo project',
      toolchainLabel: 'Toolchain',
      mathlibLabel: 'Mathlib',
      mathlibPresent: 'Detected',
      mathlibAbsent: 'Absent (minimal project)',
      filesHeading: 'Project files',
      readOnlyNote:
        'Non-destructive inspection: existing project files are never altered automatically.',
    },
    editor: {
      staticExampleTitle: 'Static example — Lean engine offline',
      staticExampleNotice:
        'This file is loaded from the isolated demo directory. Without an active Lean session, no formal compilation or proof checking is performed.',
      cursorLabel: 'Cursor',
      versionLabel: 'Version',
      unsavedChanges: 'Modified locally',
      synced: 'LSP synced',
      noFileSelected: 'Select a Lean file from the project panel.',
    },
    proof: {
      authorityBannerLean: 'Formal source: direct response from Lean 4 server',
      authorityBannerStatic: 'Static example — Not verified by Lean 4',
      unknownOrUnavailable: 'Unknown / Unavailable',
      unknownDescription:
        'No proof state data has been received from the Lean 4 server at this cursor position. The application never infers goals using heuristic local parsing.',
      goalsHeading: 'Current goals',
      hypothesesHeading: 'Hypotheses',
      targetHeading: 'Target goal',
      termGoalHeading: 'Term goal',
      noGoalsRemaining: 'No remaining goals reported by Lean.',
      originLabel: 'Origin',
      originValues: {
        'lean-lsp': 'Lean LSP',
        'lean-rpc': 'Lean RPC / InfoView',
        'lean-cli': 'Lean CLI',
        'app-derived': 'App-derived',
        'static-example': 'Static example',
        pedagogical: 'Pedagogical note',
        'ai-proposal': 'AI proposal',
      },
      staticIllustrationTitle: 'Static example pedagogical note',
      staticIllustrationNote:
        'Static illustration not executed by Lean. Does not represent formal verification.',
      inspectingSubexpr: 'Subexpression inspection',
      subexprTypeLabel: 'Type',
      subexprExplicitLabel: 'Explicit form',
      subexprDocLabel: 'Documentation',
      subexprUnavailable: 'No Lean RPC or hover details returned for this term.',
      clickToInspectHint: 'Click an interactive subexpression to inspect its Lean type',
    },
    outline: {
      heading: 'File declarations',
      emptyConnected:
        'No symbols returned by Lean for this file: the LSP may still be indexing, or the file declares nothing (see Phase0Demo/Basic.lean).',
      emptyDisconnected: 'Connect Lean 4 to load declarations (documentSymbol).',
      analyzeTheorem: 'Analyze theorem',
    },
    verification: {
      verified_by_lean: 'Verified by Lean 4 (0 errors)',
      failed_in_lean: 'Failed in Lean 4',
      checking: 'Checking in Lean 4',
      not_verified: 'Not verified',
      engine_unavailable: 'Lean engine unavailable — Not verified',
      unknown: 'Unknown status',
      authorityLabel: 'Authority',
      authorityLean4: 'Lean 4 Engine',
      authorityNone: 'No formal authority',
    },
    diagnostics: {
      emptyConnected: 'No diagnostics reported by Lean 4 for the current document version.',
      emptyDisconnected: 'Connect the Lean 4 service to receive real LSP diagnostics.',
      lineCol: 'Line · Col',
      severity: {
        error: 'Error',
        warning: 'Warning',
        information: 'Info',
        hint: 'Hint',
      },
    },
    logs: {
      empty: 'No technical log entries recorded in this session.',
    },
    settings: {
      title: 'Workspace Settings',
      description: 'Configure interface language, theme, and local Lean Bridge connection.',
      languageLabel: 'Interface language',
      themeLabel: 'Appearance',
      themeLight: 'Light mode',
      themeDark: 'Dark mode',
      bridgeUrlLabel: 'Local Lean Bridge endpoint',
      securityNote:
        'The Lean Bridge service accepts only authenticated local requests using an in-memory ephemeral session token and rejects external origins.',
      aiSectionTitle: 'Pedagogical assistant (OpenRouter AI)',
      aiSectionDescription:
        'OpenRouter free models only (":free" ids). The AI explains proof steps; it never verifies anything — Lean 4 remains the sole formal authority.',
      aiStatusLabel: 'Status',
      aiConfigured: 'Configured',
      aiNotConfigured: 'Not configured',
      aiKeyLabel: 'OpenRouter API key',
      aiKeyPlaceholder: 'sk-or-…',
      aiModelLabel: 'Free model',
      aiModelDefault: '— Pick a free model —',
      aiSave: 'Save AI configuration',
      aiSaved: 'AI configuration saved (bridge memory only).',
      aiSaveError: 'Failed to save the AI configuration.',
      aiKeyNote:
        'The key stays in local bridge memory and is never written to disk nor returned by the API.',
      aiInvalidModel: 'Pick a valid free model.',
    },
    architecture: {
      title: 'Feasibility Validation: Lean 4 Proof States',
      subtitle:
        'Technical summary of LSP, InfoView, UserWidgets, and ProofWidgets4 documented in docs/architecture/LEAN_PROOF_STATE_SPIKE.md.',
      spikeSummaryTitle: 'Core Protocol Finding',
      spikeSummaryBody:
        'Standard LSP only publishes diagnostics (textDocument/publishDiagnostics). Goals and hypotheses rely on Lean 4 server extensions: $/lean/plainGoal (pretty-printed text), $/lean/plainTermGoal, and $/lean/rpc/connect + $/lean/rpc/call (Lean.Widget.getInteractiveGoals) for structured typed expressions.',
      accessibleDataTitle: 'Data Accessible from Lean 4',
      unavailableDataTitle: 'Protocol Limits & Unavailable Data',
      recommendationTitle: 'Phase 1 Recommendation',
      recommendationBody:
        'Adopt $/lean/rpc/call (Lean.Widget.getInteractiveGoals) as the primary structured source with explicit fallback to $/lean/plainGoal, never parsing Lean source code on the client to guess tactic states.',
    },
    ai: {
      panelTitle: 'Pedagogical assistant (AI)',
      panelDescription:
        'Pedagogical explanation generated by a free OpenRouter model from the data Lean actually returned.',
      explainButton: 'Explain with AI',
      busy: 'The AI is writing its explanation…',
      notConfigured:
        'AI assistant not configured: provide an OpenRouter API key and a free model in Settings.',
      errorPrefix: 'AI request failed',
      disclaimerTitle: 'AI proposal — never a formal confirmation',
      disclaimerBody:
        'This text is generated by a language model (origin ai-proposal, isFormalProof: false). Only the Lean 4 engine confirms proof validity.',
      empty: 'No AI explanation requested yet.',
      modelLabel: 'Model',
    },
    visualizer: {
      tabLabel: 'Proof Flow',
      stateTabLabel: 'Current Goal',
      title: 'Interactive Proof Step Explorer',
      extractTimeline: 'Query timeline (Lean)',
      showStaticShowcase: 'Explore static example (implication_demo)',
      hideStaticShowcase: 'Hide static example',
      staticShowcaseTitle: 'Static example — Interactive pedagogical walkthrough',
      staticShowcaseNotice:
        'Static illustration not executed by Lean 4. Lets you step through tactic progression offline without claiming formal verification.',
      stepLabel: 'Step',
      prevStep: 'Previous',
      nextStep: 'Next',
      play: 'Play',
      pause: 'Pause',
      reset: 'Reset',
      goalsBefore: 'Goals before',
      goalsAfter: 'Goals after',
      hypothesisFlow: 'Hypotheses → Goal flow',
      noHypotheses: 'No local hypotheses at this step.',
      unavailableTitle: 'Proof timeline unavailable',
      unavailableBody:
        'Connect a Lean 4 engine to inspect real line-by-line proof states via Lean RPC, or open the static example walkthrough below.',
      viewModeTimeline: 'Timeline',
      viewModeTree: 'Proof tree',
      showBranchingShowcase: 'Branching example (conj_branching_demo)',
      addedHyps: 'Added hypotheses',
      removedHyps: 'Consumed hypotheses',
      branchSplitLabel: 'Branching',
      closedGoalLabel: 'Closed',
      openGoalsCount: 'goal(s)',
      treeUnavailable: 'No graph structure available for this timeline.',
      mvarBranchesHeading: 'Subgoal branches (mvarId / case)',
      mvarBranchOpen: 'Open',
      mvarBranchClosed: 'Closed',
      mvarIdLabel: 'mvarId',
      dependenciesHeading: 'Resolved Lean Dependencies',
      noDependencies: 'No external dependencies resolved across these tactic steps.',
      moduleLabel: 'Module',
      spawnedLabel: 'Spawned',
      closedBranchLabel: 'Closed',
      branchClosedPrefix: 'goal closed at step',
      branchGoalMissing: 'goal absent from this step’s snapshot (branch not focused).',
      branchFocusLabel: 'Selected branch goal',
      clearBranchSelection: 'Clear branch selection',
      stepsLabel: 'Steps',
      signatureLabel: 'Lean signature',
      unresolvedDependency: 'Unresolved (LSP failure)',
    },
    workspaceTrust: {
      modalTitle: 'Workspace Trust Approval',
      modalDescription:
        'Launching Lean/Lake on an external project may execute macros and elaboration code defined in lakefile.lean or source files.',
      projectPathLabel: 'Inspected project path',
      warningTitle: 'Verify project provenance before starting Lean',
      warningBody:
        'Only approve directories you trust. Until approved, the project remains read-only and Lean LSP will not be started.',
      approveButton: 'Trust & Allow Lean',
      trustedBadgeDemo: 'Isolated demo trusted',
      trustedBadgeUser: 'Trusted by user',
      untrustedBadge: 'Untrusted (read-only)',
      inspectExternalButton: 'Inspect allowed folder',
      externalPathPlaceholder: 'Path inside LEAN_WORKSPACE_ROOT',
    },
    onboarding: {
      startButton: 'Guided tour',
      stepOf: 'Step',
      next: 'Next',
      previous: 'Previous',
      skip: 'Skip',
      finish: 'Finish',
      welcomeTitle: 'Welcome to Lean Visual Lab',
      welcomeBody:
        'Layered architecture: this UI talks to the local Lean Bridge (port 43120), which drives the real Lean 4 engine over LSP. This tour walks you through the validated workflows.',
      connectTitle: 'Connect the Lean engine',
      connectBody:
        'This button starts a real LSP session (lake env lean --server). The status bar switches to "Connected to Lean 4" with the detected compiler version.',
      connectBodyConnected:
        'The engine is connected: the status bar shows the real Lean version. The LSP lifecycle (keepAlive, fileProgress) is active.',
      demoTitle: 'Open the demo project',
      demoBody:
        'The demo project is pre-approved (Workspace Trust): Lean only starts on trusted folders. Opening it never alters user files.',
      demoBodyOpen:
        'The demo project is open (badge "Approved isolated demo"). Browse its files in the left panel.',
      declarationsTitle: 'File declarations',
      declarationsBody:
        'The document theorems come from the real LSP (getDocumentSymbols). Click one of them: the displayed proof timeline will cover only that theorem.',
      proofStateTitle: 'Proof state',
      proofStateBody:
        'This panel queries Lean at the cursor position: goals, hypotheses, target — never rebuilt by local syntax parsing. Authority: Lean 4 engine.',
      subexprTitle: 'Subexpression inspection',
      subexprBody:
        'In "Current state", click an underlined term (e.g. hP): a card shows its type, explicit form or documentation, returned by Lean RPC / hover.',
      graphTitle: 'Proof graph',
      graphBody:
        'The "Proof graph" tab shows the tree: one node per tactic, added hypotheses (+hP, +hQ) and the final closed status. Subgoal branches (mvarId) are clickable: the visualizer then shows only the selected branch goal, and the editor selects the matching tactic line.',
      aiSettingsTitle: 'Configure the AI assistant (OpenRouter)',
      aiSettingsBody:
        'Open Settings (gear icon), "Pedagogical assistant" section: paste your OpenRouter key and pick a free model (:free suffix). The key stays in the local bridge memory: never written to disk, never returned by the API.',
      aiSettingsBodyConfigured:
        'The AI is configured: an OpenRouter key and a free model are active ("Pedagogical assistant" section in Settings). The key stays in the local bridge memory: never written to disk, never returned by the API.',
      aiAssistantTitle: 'Pedagogical assistant (AI)',
      aiAssistantBody:
        'In the workbench, the AI panel sends the current goal and tactic line — exactly as Lean returned them — to a free OpenRouter model. The proposal always comes with the "never a formal confirmation" warning: authority remains the Lean 4 engine.',
      positionTipTitle: 'The position pitfall',
      positionTipBody:
        'Lean semantics: a position at the start of a tactic line captures the state BEFORE the tactic; at the end of the line, AFTER. The app uses end-of-line — that is why the final node shows "closed".',
      doneTitle: 'You know everything',
      doneBody:
        'Bonus: switch to Edit mode, introduce a mistake and sync — real diagnostics stream back live. The full report lives in docs/reports/.',
      autoDemo: 'Auto demo',
      autoDemoStop: 'Stop demo',
      autoDemoHint:
        'The app performs each action itself at a slow pace — follow the enlarged cursor.',
    },
  },
};

export function getDictionary(locale: SupportedLocale): TranslationDictionary {
  return translations[locale];
}

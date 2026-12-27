import { flowTranslations, type FlowDictionary } from './flowTranslations';
import { cockpitTranslations, type CockpitDictionary } from './cockpitTranslations';
import {
  projectCreationEn,
  projectCreationFr,
  type ProjectCreationDictionary,
} from './projectCreationTranslations';
import { guideTranslations, type GuideDictionary } from './guideTranslations';
import { screenTourTranslations, type ScreenTourDictionary } from './screenTourTranslations';
import { learnGlossary, learnTranslations, type LearnDictionary } from './learnTranslations';

export type SupportedLocale = 'fr' | 'en';

export interface GlossaryEntry {
  /** Stable id, the same in every language, for links from other pages. */
  id?: string;
  term: string;
  definition: string;
}

export interface EncyclopediaSection {
  id: string;
  title: string;
  paragraphs: string[];
  code?: string;
  codeCaption?: string;
}

export interface TranslationDictionary {
  appName: string;
  phaseLabel: string;
  nav: {
    welcome: string;
    workbench: string;
    documentation: string;
    library: string;
    guides: string;
    learn: string;
    explorer: string;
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
    saveDocument: string;
    renameProject: string;
    deleteProject: string;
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
    docsLink: string;
    authorityRuleTitle: string;
    authorityRuleBody: string;
    environmentSummaryTitle: string;
    capabilitiesTitle: string;
    capabilityItems: readonly string[];
    startButton: string;
    environmentIssueTitle: string;
    environmentIssueBody: string;
    environmentIssueAction: string;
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
    requestedToolchain: string;
    mathlibLabel: string;
    mathlibPresent: string;
    mathlibAbsent: string;
    technicalDetails: string;
    filesHeading: string;
    readOnlyNote: string;
    newFile: {
      button: string;
      label: string;
      placeholder: string;
      create: string;
      cancel: string;
      hint: string;
      mathlibHint: string;
      demo: string;
      untrusted: string;
      invalid: string;
      exists: string;
      folderMissing: string;
      created: string;
    };
    configBadge: string;
    workspaceHeading: string;
    searchPlaceholder: string;
    noResults: string;
    activeProjectBadge: string;
    renamePrompt: string;
    renameModalTitle: string;
    renameModalDescription: string;
    renameCurrentLabel: string;
    renameInvalidError: string;
    deleteConfirm: string;
    deleteModalTitle: string;
    deleteWarningTitle: string;
  };
  editor: {
    staticExampleTitle: string;
    staticExampleNotice: string;
    cursorLabel: string;
    versionLabel: string;
    unsavedChanges: string;
    synced: string;
    noFileSelected: string;
    modeEdit: string;
    modeView: string;
  };
  unsaved: {
    badge: string;
    badgeTip: string;
    savedLabel: string;
    fileMark: string;
    fileSavedMark: string;
    importNotice: string;
    diskChanged: string;
    diskChangedUnsaved: string;
    reloadFromDisk: string;
    keepEditorVersion: string;
    dismiss: string;
    modalTitle: string;
    modalBody: string;
    modalBodyClosing: string;
    modalReadOnly: string;
    save: string;
    discard: string;
    saveAndClose: string;
    discardAndClose: string;
  };
  proof: {
    authorityBannerLean: string;
    authorityBannerStatic: string;
    unknownOrUnavailable: string;
    unknownDescription: string;
    noGoalAtCursor: string;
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
    subexprStale: string;
    disclosureLabel: string;
    disclosureLevels: {
      discovery: string;
      intermediate: string;
      expert: string;
    };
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
    checkingProgress: string;
    not_verified: string;
    engine_unavailable: string;
    unknown: string;
    authorityLabel: string;
    authorityLean4: string;
    authorityNone: string;
    timeoutNotice: string;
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
    guidedWorkflowLabel: string;
    guidedWorkflowShown: string;
    guidedWorkflowHidden: string;
    screenTourPromptsLabel: string;
    screenTourPromptsShown: string;
    screenTourPromptsHidden: string;
    screenTourReset: string;
    screenTourResetDone: string;
    bridgeUrlLabel: string;
    securityNote: string;
    systemSectionTitle: string;
    systemSectionDescription: string;
    technicalSectionTitle: string;
    updateSectionTitle: string;
    updateVersionLabel: string;
    updateChecking: string;
    updateAvailableLabel: string;
    updateUpToDate: string;
    updateAhead: string;
    updateCheckFailed: string;
    updateCheckButton: string;
    updateCheckingButton: string;
    updateDownloadButton: string;
    updateDownloadHelp: string;
    updateBannerTitle: string;
    updateOpenFailed: string;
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
  widgets: {
    title: string;
    intro: string;
    component: string;
    needsCode: string;
    omissions: {
      component: string;
      'external-resource': string;
      interaction: string;
      'unknown-content': string;
      'too-large': string;
    };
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
    transmittedFieldsLabel: string;
    transmittedFieldsValue: string;
    expandHint: string;
    collapseHint: string;
    readyBadge: string;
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
    beforeTacticHint: string;
    keyboardNavHint: string;
    zoomOut: string;
    zoomIn: string;
    zoomReset: string;
    collapseBranch: string;
    expandBranch: string;
    compactModeLabel: string;
    heuristicParentBadge: string;
    activePathLabel: string;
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
  docs: {
    title: string;
    subtitle: string;
    glossaryTab: string;
    encyclopediaTab: string;
    searchPlaceholder: string;
    codeCaption: string;
  };
  glossary: GlossaryEntry[];
  encyclopedia: EncyclopediaSection[];
  library: {
    title: string;
    subtitle: string;
    statusTitle: string;
    stateReady: string;
    stateBusy: string;
    stateError: string;
    stateIncompatibleToolchain: string;
    stateNotCreated: string;
    stateUnknown: string;
    installButton: string;
    cancelButton: string;
    installHint: string;
    incompatibleToolchainHint: string;
    catalogProvenanceNote: string;
    errorPrefix: string;
    pathLabel: string;
    toolchainLabel: string;
    needMathlib: string;
    domainsLabel: string;
    theoremsLabel: string;
    importButton: string;
    catalogFileNote: string;
    openCatalogButton: string;
    search: {
      title: string;
      placeholder: string;
      hint: string;
      provenance: string;
      needMathlib: string;
      indexing: string;
      filesLabel: string;
      unavailable: string;
      error: string;
      noResult: string;
      indexedLabel: string;
      resultsLabel: string;
      resultLabel: string;
      shownLabel: string;
      refine: string;
      showSource: string;
      hideSource: string;
      sourceLoading: string;
      sourceError: string;
      sourceTruncated: string;
      kinds: Record<string, string>;
    };
    alphabet: {
      title: string;
      intro: string;
      needMathlib: string;
      lettersLabel: string;
      otherLetter: string;
      topicLabel: string;
      topicsLabel: string;
      theoremLabel: string;
      theoremsLabel: string;
      rootTopic: string;
      rootHint: string;
      namespacesLabel: string;
      filterPlaceholder: string;
      noTopic: string;
      searchTopic: string;
      showMore: string;
      shownOf: string;
      loading: string;
      error: string;
    };
    pattern: {
      title: string;
      placeholder: string;
      hint: string;
      examplesLabel: string;
      submit: string;
      needSession: string;
      provenance: string;
      running: string;
      firstRunNote: string;
      resultsLabel: string;
      resultLabel: string;
      noResult: string;
      truncated: string;
      error: string;
      leanErrors: string;
    };
  };
  workflow: {
    title: string;
    collapseTip: string;
    expandTip: string;
    statusDone: string;
    statusActive: string;
    statusPending: string;
    goButton: string;
    pageWelcome: string;
    pageWorkbench: string;
    pageLibrary: string;
    connectLabel: string;
    connectInstruction: string;
    connectSuccess: string;
    projectLabel: string;
    projectInstruction: string;
    projectSuccess: string;
    contentLabel: string;
    contentInstruction: string;
    contentSuccess: string;
    syncLabel: string;
    syncInstruction: string;
    syncSuccess: string;
    exploreLabel: string;
    exploreInstruction: string;
    exploreSuccess: string;
    resultLabel: string;
    resultInstruction: string;
    resultSuccessPending: string;
    resultOk: string;
    resultError: string;
    stepActionTip: string;
    autoMode: string;
    dragTip: string;
  };
  flow: FlowDictionary;
  cockpit: CockpitDictionary;
  projectCreation: ProjectCreationDictionary;
  guide: GuideDictionary;
  learn: LearnDictionary;
  screenTour: ScreenTourDictionary;
  tooltips: { [key: string]: string };
}

export const translations: Record<SupportedLocale, TranslationDictionary> = {
  fr: {
    appName: 'Lean Visual Lab',
    phaseLabel: 'Lean 4 · Cartes de validation et cockpit de preuve',
    nav: {
      welcome: 'Accueil',
      workbench: 'Espace de travail',
      documentation: 'Documentation',
      library: 'Bibliothèque',
      guides: 'Guides',
      learn: 'Fondamentaux',
      explorer: 'Explorateur',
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
      saveDocument: 'Enregistrer',
      renameProject: 'Renommer',
      deleteProject: 'Supprimer',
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
        'Atelier reliant un environnement Lean 4 réel, le protocole LSP et un modèle de données strict séparant l’autorité formelle des annotations pédagogiques.',
      docsLink: 'Nouveau sur Lean ? Ouvrez la Documentation : glossaire et encyclopédie illustrée.',
      authorityRuleTitle: 'Règle d’autorité formelle',
      authorityRuleBody:
        'Lean 4 demeure le seul moteur autorisé à confirmer la validité d’une preuve. En l’absence de moteur connecté, aucune vérification formelle n’est simulée et les illustrations restent explicitement marquées « Exemple statique ».',
      environmentSummaryTitle: 'État réel de l’environnement détecté',
      capabilitiesTitle: 'Ce que cette application garantit',
      capabilityItems: [
        'Détection réelle des binaires elan, lean et lake sans modification des projets existants.',
        'Pont local sécurisé (boucle locale uniquement, jeton de session éphémère, confinement des chemins).',
        'Communication LSP JSON-RPC avec synchronisation de documents et diagnostics réels.',
        'Validation de faisabilité pour l’extraction des objectifs via $/lean/plainGoal et Lean RPC.',
      ],
      startButton: 'Ouvrir l’espace de travail',
      environmentIssueTitle: 'Lean n’est pas encore opérationnel sur cet ordinateur',
      environmentIssueBody:
        'Un outil requis (elan, lean ou lake) est introuvable. Ouvrez les Paramètres (bouton en haut à droite) : la section « État du système » détaille ce qui manque et comment l’installer. Une fois l’installation faite, cliquez sur « Vérifier environnement » dans cette section.',
      environmentIssueAction: 'Ouvrir les paramètres',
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
      configBadge: 'paramètres',
      noProjectTitle: 'Aucun projet Lean ouvert',
      noProjectDescription:
        'Ouvrez le projet de démonstration isolé pour inspecter les fichiers Lean et tester la session LSP sans modifier vos projets personnels.',
      isolatedDemoBadge: 'Projet de démonstration isolé',
      workspaceHeading: 'Projets de l’espace de travail',
      searchPlaceholder: 'Rechercher un projet…',
      noResults: 'Aucun projet trouvé',
      activeProjectBadge: 'ouvert',
      renamePrompt: 'Nouveau nom du projet :',
      renameModalTitle: 'Renommer le projet',
      renameModalDescription:
        'Le dossier du projet sera renommé dans l’espace de travail. La session Lean active sera fermée si nécessaire et l’approbation de confiance devra être renouvelée.',
      renameCurrentLabel: 'Nom actuel',
      renameInvalidError:
        'Nom invalide : évitez les séparateurs de chemin, les points initiaux ou plus de 128 caractères.',
      deleteConfirm:
        'Supprimer définitivement le projet « {name} » et tous ses fichiers ? Cette action est irréversible.',
      deleteModalTitle: 'Supprimer définitivement le projet ?',
      deleteWarningTitle: 'Suppression irréversible sur disque',
      toolchainLabel: 'Chaîne d’outils',
      requestedToolchain: 'Lean demandé par le projet :',
      mathlibLabel: 'Mathlib',
      mathlibPresent: 'Détectée',
      mathlibAbsent: 'Absente (projet minimal)',
      technicalDetails: 'Détails techniques',
      filesHeading: 'Fichiers du projet',
      readOnlyNote:
        'Ouverture non destructive : aucun fichier source utilisateur n’est altéré automatiquement.',
      newFile: {
        button: 'Nouveau fichier',
        label: 'Chemin du nouveau fichier',
        placeholder: 'Dossier/MonFichier.lean',
        create: 'Créer',
        cancel: 'Annuler',
        hint: 'Lettres, chiffres et « _ », en commençant par une lettre ; le dossier doit déjà exister. Un fichier existant n’est jamais remplacé.',
        mathlibHint: 'Le projet contient Mathlib : le fichier commencera par « import Mathlib ».',
        demo: 'Le projet de démonstration est protégé : ouvrez un projet de l’espace de travail pour créer un fichier.',
        untrusted: 'Approuvez d’abord le projet pour y créer un fichier.',
        invalid: 'Nom invalide : utilisez par exemple MathlibDemo/MesTheoremes.lean.',
        exists: 'Un fichier de ce nom existe déjà : choisissez un autre nom.',
        folderMissing: 'Ce dossier n’existe pas dans le projet.',
        created: 'Fichier « {file} » créé et ouvert.',
      },
    },
    editor: {
      staticExampleTitle: 'Exemple statique — Hors connexion moteur Lean',
      staticExampleNotice:
        'Ce code est celui du fichier sur disque. Sans session Lean active, aucune compilation ni preuve formelle n’est exécutée.',
      cursorLabel: 'Curseur',
      versionLabel: 'Version',
      unsavedChanges: 'Non enregistré',
      synced: 'Enregistré',
      noFileSelected: 'Sélectionnez un fichier Lean dans le panneau de gauche.',
      modeEdit: 'Éditer',
      modeView: 'Lire',
    },
    unsaved: {
      badge: 'Non enregistré',
      badgeTip:
        'Le texte de l’éditeur diffère du fichier sur le disque. « Synchroniser avec Lean » le fait vérifier sans l’enregistrer ; « Enregistrer » l’écrit dans le fichier.',
      savedLabel: 'Enregistré',
      fileMark: 'modifié, non enregistré',
      fileSavedMark: 'enregistré sur le disque',
      diskChanged:
        '{file} a été modifié sur le disque, en dehors de l’application. L’éditeur montre encore l’ancienne version, et c’est elle que Lean vérifie.',
      diskChangedUnsaved:
        '{file} a été modifié sur le disque, en dehors de l’application, alors que l’éditeur a des modifications non enregistrées. Recharger les perd ; garder la version de l’éditeur puis enregistrer écrase celle du disque.',
      reloadFromDisk: 'Recharger depuis le disque',
      keepEditorVersion: 'Garder la version de l’éditeur',
      importNotice:
        '« {name} » a été ajouté à la fin de {file}. Lean le vérifie, mais le fichier n’est pas encore enregistré : cliquez sur « Enregistrer » pour le garder.',
      dismiss: 'Fermer ce message',
      modalTitle: 'Modifications non enregistrées',
      modalBody:
        'Le fichier {file} a été modifié dans l’éditeur et n’est pas enregistré. Si vous continuez sans enregistrer, ces modifications seront perdues.',
      modalBodyClosing:
        'Le fichier {file} a été modifié dans l’éditeur et n’est pas enregistré. Si vous fermez sans enregistrer, ces modifications seront perdues.',
      modalReadOnly:
        'Le projet de démonstration est en lecture seule : ses fichiers ne peuvent pas être enregistrés.',
      save: 'Enregistrer et continuer',
      discard: 'Continuer sans enregistrer',
      saveAndClose: 'Enregistrer et fermer',
      discardAndClose: 'Fermer sans enregistrer',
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
      noGoalAtCursor:
        'Lean ne signale aucun objectif (tactique ou terme) à la position du curseur. Placez le curseur dans une preuve.',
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
      subexprStale: 'Obsolète — déplacez le curseur ou resynchronisez le document',
      disclosureLabel: 'Niveau',
      disclosureLevels: {
        discovery: 'Découverte',
        intermediate: 'Intermédiaire',
        expert: 'Expert',
      },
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
      checkingProgress: 'Vérification Lean en cours · L{line}/{total}',
      not_verified: 'Non vérifié',
      engine_unavailable: 'Moteur Lean indisponible — Non vérifié',
      unknown: 'Statut inconnu',
      authorityLabel: 'Autorité',
      authorityLean4: 'Moteur Lean 4',
      authorityNone: 'Aucune autorité formelle',
      timeoutNotice:
        "La vérification Lean n'a pas abouti après 3 minutes (les gros imports Mathlib peuvent être longs, mais le moteur semble bloqué). Consultez les journaux techniques, puis relancez « Synchroniser avec Lean ».",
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
      guidedWorkflowLabel: 'Parcours guidé',
      guidedWorkflowShown: 'Affiché',
      guidedWorkflowHidden: 'Masqué',
      screenTourPromptsLabel: 'Aide à la première visite d’un écran',
      screenTourPromptsShown: 'Proposée',
      screenTourPromptsHidden: 'Désactivée',
      screenTourReset: 'Reproposer l’aide sur tous les écrans',
      screenTourResetDone: 'L’aide sera reproposée à la prochaine visite de chaque écran.',
      bridgeUrlLabel: 'Point d’accès local Lean Bridge',
      securityNote:
        'Le service Lean Bridge n’accepte que les requêtes locales authentifiées par jeton éphémère en mémoire et rejette toute origine externe.',
      systemSectionTitle: 'État du système',
      systemSectionDescription:
        'Outils Lean détectés sur cet ordinateur et garanties techniques de l’application. Si un outil est manquant, installez elan (gestionnaire officiel de Lean 4, voir lean-lang.org), redémarrez l’application, puis cliquez sur « Vérifier environnement » ci-dessous.',
      technicalSectionTitle: 'Informations techniques : faisabilité & protocole',
      updateSectionTitle: 'Mises à jour',
      updateVersionLabel: 'Version installée',
      updateChecking: 'Recherche de la dernière version publiée…',
      updateAvailableLabel: 'Nouvelle version disponible :',
      updateUpToDate: 'Vous utilisez la dernière version publiée.',
      updateAhead: 'Cette version est plus récente que la dernière version publiée.',
      updateCheckFailed:
        'Impossible de vérifier les mises à jour. Vérifiez la connexion et, sur le bureau, l’installation et la connexion de GitHub CLI (gh auth login) ; vous pouvez aussi ouvrir la page des versions.',
      updateCheckButton: 'Vérifier les mises à jour',
      updateCheckingButton: 'Vérification…',
      updateDownloadButton: 'Ouvrir les téléchargements',
      updateDownloadHelp:
        'Depuis la page officielle, téléchargez le .deb et son fichier .sha256, vérifiez-le, puis installez-le sur Debian/Ubuntu avec :',
      updateBannerTitle: 'Une nouvelle version de Lean Visual Lab est disponible :',
      updateOpenFailed:
        'La page n’a pas pu être ouverte automatiquement. Copiez ce lien dans votre navigateur :',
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
    widgets: {
      title: 'Widgets Lean',
      intro:
        'Contenu produit par du code Lean à la position du curseur. L’application dessine ses données sans exécuter le JavaScript des bibliothèques. Ce n’est pas un verdict sur la preuve.',
      component: 'Composant interactif non affiché',
      needsCode:
        'Ce widget a besoin de son propre JavaScript, que l’application n’exécute pas. Il s’affiche dans VS Code.',
      omissions: {
        component: 'Un composant interactif n’est pas affiché : il a besoin de son JavaScript.',
        'external-resource': 'Une image ou un média n’est pas chargé.',
        interaction: 'Les liens, boutons et actions sont inactifs.',
        'unknown-content':
          'Une partie du contenu ou de la mise en forme n’est pas prise en charge.',
        'too-large': 'Widget trop grand : la fin n’est pas affichée.',
      },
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
      transmittedFieldsLabel: 'Données transmises à OpenRouter',
      transmittedFieldsValue:
        'nom du théorème, extrait Lean ciblé, ligne courante, but, hypothèses (max 10), diagnostics Lean (max 5), statut de vérification, langue',
      expandHint: 'Ouvrir pour voir le détail et l’explication IA',
      collapseHint: 'Replier l’assistant IA',
      readyBadge: 'Explication prête',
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
      openGoalsCount: '{count} but|{count} but|{count} buts',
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
      beforeTacticHint: 'État des buts avant exécution de la tactique',
      keyboardNavHint: 'Clavier : ←/→ ou ↑/↓, Origine/Fin',
      zoomOut: 'Réduire le zoom',
      zoomIn: 'Agrandir le zoom',
      zoomReset: 'Réinitialiser le zoom',
      collapseBranch: 'Replier la branche',
      expandBranch: 'Déplier la branche',
      compactModeLabel: 'Vue compacte',
      heuristicParentBadge: 'parent positionnel',
      activePathLabel: 'Chemin actif',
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
    docs: {
      title: 'Documentation',
      subtitle:
        'Tout le vocabulaire de Lean 4 et de cette application, expliqué sans prérequis : un glossaire des termes, puis une encyclopédie illustrée par les théorèmes du projet de démonstration.',
      glossaryTab: 'Glossaire',
      encyclopediaTab: 'Encyclopédie Lean',
      searchPlaceholder: 'Rechercher un terme…',
      codeCaption: 'Exemple — projet de démonstration',
    },
    glossary: [
      {
        id: 'lean4',
        term: 'Lean 4',
        definition:
          "Langage de programmation et assistant de preuve, créé par Leonardo de Moura et développé aujourd'hui par la Lean FRO et la communauté. Il sert à écrire des définitions mathématiques et des théorèmes, et surtout à vérifier mécaniquement que chaque preuve est correcte — sans faire confiance à l'humain qui l'a écrite.",
      },
      {
        id: 'theorem',
        term: 'Théorème (theorem)',
        definition:
          'Une affirmation mathématique précédée du mot-clé `theorem`, accompagnée de sa preuve. Exemple : `theorem add_zero_demo (n : Nat) : n + 0 = n := by rfl` affirme que pour tout entier naturel n, n + 0 = n.',
      },
      {
        id: 'proof',
        term: 'Preuve',
        definition:
          "La suite d'instructions qui convainc Lean qu'un théorème est vrai. Elle s'écrit après `:= by` (mode tactique) ou directement comme un terme. Une preuve acceptée par le noyau de Lean est vérifiée de façon mécanique : c'est la garantie formelle.",
      },
      {
        id: 'tactic',
        term: 'Tactique',
        definition:
          "Une instruction qui transforme l'objectif à prouver, une petite étape de raisonnement. Exemples : `rfl` (« c'est la même chose des deux côtés »), `intro` (« prenons un cas »), `exact h` (« l'hypothèse h suffit »). La preuve est terminée quand il n'y a plus rien à prouver.",
      },
      {
        id: 'goal',
        term: 'But (goal)',
        definition:
          "Ce qu'il reste à prouver à un instant donné, affiché comme `n + 0 = n`. Le panneau « État de preuve » de l'application montre le ou les buts renvoyés par Lean à la position du curseur.",
      },
      {
        id: 'hypothesis',
        term: 'Hypothèse',
        definition:
          'Ce qui est admis dans le contexte de la preuve. Dans `theorem implication_demo (P Q : Prop) (hP : P) : P → Q → P`, `hP : P` est une hypothèse nommée : « on sait que P est vrai ».',
      },
      {
        id: 'propNat',
        term: 'Prop / Nat',
        definition:
          '`Prop` est le type des propositions logiques (énoncés vrais ou faux) ; `Nat` est le type des entiers naturels 0, 1, 2…. Lean est un langage typé : chaque objet a un type, ce qui rend les énoncés sans ambiguïté.',
      },
      {
        id: 'mvarId',
        term: 'mvarId (metavariable)',
        definition:
          "Identifiant interne d'un but de preuve chez Lean. Quand une tactique comme `constructor` scinde un but en deux sous-buts, chacun garde son propre mvarId — c'est ce que l'application utilise pour dessiner l'arbre de preuve fidèle au moteur.",
      },
      {
        id: 'rfl',
        term: 'rfl (réflexivité)',
        definition:
          'Tactique qui clôt un but dont les deux membres sont, par définition, la même chose. `n + 0 = n` se prouve par `rfl` car ajouter zéro à droite est défini comme ne rien changer.',
      },
      {
        id: 'intro',
        term: 'intro',
        definition:
          'Tactique qui « ouvre » une implication : pour prouver `P → Q`, `intro hP` suppose que P est vrai et le nomme hP. Dans le projet démo, `implication_demo` commence par `intro hP hQ`.',
      },
      {
        id: 'exact',
        term: 'exact',
        definition:
          "Tactique qui clôt un but en fournissant exactement la preuve demandée : `exact hP` termine la branche quand le but est P et que l'hypothèse hP est disponible.",
      },
      {
        id: 'apply',
        term: 'apply',
        definition:
          "Tactique qui réduit le but en utilisant un théorème existant : `apply hPQ` transforme le but `Q` en but `P` si `hPQ : P → Q`. La preuve de modus_ponens_demo l'utilise.",
      },
      {
        id: 'rw',
        term: 'rw (rewrite)',
        definition:
          "Tactique de réécriture : `rw [Nat.zero_add]` remplace dans le but `0 + n` par `n`, grâce au théorème de la bibliothèque standard. C'est la tactic de manipulation d'équations.",
      },
      {
        id: 'constructor',
        term: 'constructor',
        definition:
          "Tactique qui décompose une preuve selon la structure de l'énoncé. Pour `P ∧ Q` (« P et Q »), `constructor` produit deux sous-buts : prouver P, puis prouver Q — c'est le théorème and_intro_demo du projet démo.",
      },
      {
        id: 'lsp',
        term: 'LSP (Language Server Protocol)',
        definition:
          'Protocole standard entre un éditeur et un serveur de langage. Cette application parle LSP avec le vrai serveur de Lean (`lake env lean --server`) : synchronisation du document, diagnostics, symboles, définitions.',
      },
      {
        id: 'lean-rpc',
        term: 'Lean RPC ($/lean/*)',
        definition:
          "Extensions du protocole propres à Lean (`$/lean/plainGoal`, `$/lean/rpc/call`…) qui donnent accès aux informations riches : buts interactifs, flottants, inspection de sous-expressions. L'application les utilise avant tout repli.",
      },
      {
        id: 'elan',
        term: 'elan',
        definition:
          'Gestionnaire de versions de Lean : il installe et sélectionne la bonne toolchain (lue dans lean-toolchain).',
      },
      {
        id: 'lake',
        term: 'lake',
        definition:
          'Outil de construction des projets Lean : il compile les fichiers, gère les dépendances et lance le serveur LSP (`lake env lean --server`).',
      },
      {
        id: 'lakefile',
        term: 'Lakefile',
        definition:
          "Fichier de configuration d'un projet Lean (équivalent de package.json) : nom du projet, dépendances, cibles de compilation.",
      },
      {
        id: 'mathlib',
        term: 'Mathlib',
        definition:
          "La grande bibliothèque mathématique communautaire de Lean (des milliers de théorèmes). Le projet de démonstration n'en dépend pas (projet minimal) ; `Nat.zero_add` vient de la bibliothèque standard de base.",
      },
      {
        id: 'diagnostic',
        term: 'Diagnostic',
        definition:
          "Message renvoyé par Lean sur une position précise du fichier : erreur (rouge), avertissement (orange), information. Ils proviennent du vrai compilateur, jamais d'une analyse locale.",
      },
      {
        id: 'workspace-trust',
        term: 'Workspace Trust',
        definition:
          "Mécanisme de sécurité de l'application : Lean ne démarre que sur un dossier approuvé. Le projet de démonstration est pré-approuvé et isolé — aucun fichier utilisateur n'est modifié.",
      },
      {
        id: 'bridge',
        term: 'Pont (bridge)',
        definition:
          "Le petit serveur local (Node.js) qui relie l'interface graphique au moteur Lean : boucle locale uniquement, jeton de session éphémère, chemins confinés.",
      },
      {
        id: 'ai-proposal',
        term: 'Proposition IA (origine ai-proposal)',
        definition:
          "Texte pédagogique généré par un modèle de langage gratuit (OpenRouter). Toujours affiché avec l'avertissement « jamais une confirmation formelle » : seul Lean 4 peut confirmer la validité d'une preuve.",
      },
      ...learnGlossary.fr,
    ],
    encyclopedia: [
      {
        id: 'what-is-lean',
        title: "Qu'est-ce que Lean ?",
        paragraphs: [
          "Lean est à la fois un langage de programmation et un « assistant de preuve » : un logiciel dans lequel on écrit des énoncés mathématiques et des preuves, et dont le noyau vérifie mécaniquement chaque étape. Contrairement à une calculatrice ou à un tableur, Lean ne calcule pas seulement un résultat : il certifie qu'un raisonnement est correct, sans aucune intuition humaine dans la boucle de validation.",
          "Concrètement, un projet Lean est un dossier contenant des fichiers `.lean` (le Lakefile décrit le projet, lake le compile, elan gère la version). Cette application pilote un vrai environnement Lean installé sur votre machine : elle n'en simule jamais le comportement.",
        ],
      },
      {
        id: 'first-theorem',
        title: 'À quoi ressemble un théorème ?',
        paragraphs: [
          "Voici le premier théorème du projet de démonstration, ligne par ligne. L'énoncé est banal — ajouter zéro ne change rien — mais la structure est exactement celle des théorèmes les plus profonds.",
        ],
        code: 'theorem add_zero_demo (n : Nat) :\n    n + 0 = n := by\n  rfl',
        codeCaption:
          "« theorem » ouvre l'énoncé ; (n : Nat) déclare la variable ; `n + 0 = n` est la chose à prouver ; `:= by` passe en mode tactique ; `rfl` clôt la preuve en un pas.",
      },
      {
        id: 'tactics',
        title: "Qu'est-ce qu'une tactique ?",
        paragraphs: [
          "Une preuve en mode tactique ressemble à un jeu : Lean affiche un ou plusieurs buts à prouver, et chaque tactique transforme le ou les buts. La preuve est terminée quand la liste des buts est vide — dans l'application, le nœud final de l'arbre apparaît alors « closed ».",
          "Trois familles couvrent l'essentiel : ouvrir les énoncés (`intro`), les découper (`constructor`, `apply`), et les clôturer (`rfl`, `exact`, `rw`). Le second théorème du projet démo combine les deux premières familles :",
        ],
        code: 'theorem implication_demo (P Q : Prop) :\n    P → Q → P := by\n  intro hP\n  intro hQ\n  exact hP',
        codeCaption:
          "« Pour tous P et Q, si P est vrai et Q est vrai, alors P est vrai. » On suppose hP puis hQ (intro), et l'hypothèse hP suffit à conclure (exact).",
      },
      {
        id: 'branches',
        title: "Un but qui se divise : l'arbre de preuve",
        paragraphs: [
          'Certains énoncés se prouvent par cas. Pour prouver `P ∧ Q` (« P et Q »), il faut prouver P, puis Q : la tactique `constructor` crée donc deux sous-buts distincts, chacun avec son identifiant interne (mvarId).',
          "L'application construit l'arbre de preuve à partir de ce que le moteur Lean renvoie réellement : une branche par sous-but, sa naissance et sa fermeture à l'étape où une tactique la résout. Cliquez sur une branche dans l'onglet « Graphe de preuve » pour voir son but.",
        ],
        code: 'theorem and_intro_demo (P Q : Prop) (hP : P) (hQ : Q) :\n    P ∧ Q := by\n  constructor\n  exact hP\n  exact hQ',
        codeCaption:
          '`constructor` scinde le but en deux branches (gauche : P, droite : Q) ; chaque `exact` ferme une branche.',
      },
      {
        id: 'how-verification',
        title: 'Comment Lean vérifie-t-il, et que garantit cette application ?',
        paragraphs: [
          "Quand un document est synchronisé, l'application le transmet au vrai serveur Lean via le protocole LSP. Lean compile le fichier et renvoie : les diagnostics (erreurs, avertissements), les symboles du fichier, et à la position du curseur l'état de preuve complet — buts, hypothèses, cible. Chaque donnée affichée porte son origine : « lean-lsp » quand elle vient du moteur, « static example » quand Lean n'est pas connecté.",
          "La règle d'autorité est donc simple : Lean 4 est le seul à confirmer quoi que ce soit. L'interface ne devine jamais un état de preuve, et les annotations pédagogiques statiques sont explicitement marquées comme non vérifiées.",
        ],
      },
      {
        id: 'ai',
        title: "Et l'assistant IA, alors ?",
        paragraphs: [
          "Le panneau « Assistant pédagogique » envoie à un modèle de langage gratuit (OpenRouter) le contexte courant — but, hypothèses, tactique — tels que Lean les a renvoyés, et affiche l'explication obtenue. Ce texte est une proposition pédagogique, jamais une preuve : il est marqué origine « ai-proposal », non vérifié formellement, avec un avertissement visible en permanence.",
          "En résumé : Lean vérifie, l'IA vulgarise. Si l'IA contredit Lean, Lean a raison.",
        ],
      },
      {
        id: 'validation-flow',
        title: 'Lire une carte de validation',
        paragraphs: [
          "La page « Explorateur » montre le parcours d'un théorème : les buts à démontrer, les tactiques qui les ferment ou les remplacent, puis le verdict de Lean. Les buts et les tactiques sont ceux que le serveur Lean rapporte pour la version affichée du fichier ; une relation n'apparaît que si deux états observés la justifient, et un clic dessus donne sa raison.",
          "« Validé » signifie que Lean a fini de traiter cette version, qu'il ne signale aucune erreur dans la déclaration, aucun « sorry », et aucun problème dans les déclarations précédentes du fichier. Le contrôle du noyau et la liste des axiomes utilisés ne sont pas rapportés séparément par le serveur : la carte les marque « non observable ».",
          "Le bouton « Analyser les dépendances » complète la carte : Lean vérifie le fichier une seconde fois, puis indique ce que l'énoncé et la preuve utilisent, ainsi que les axiomes. Un théorème sans erreur peut reposer sur un « sorry » caché dans un autre fichier : il passe alors de « Validé » à « Avertissement ».",
          "Le fil « Projet › Fichier › Élément » change de niveau : les fichiers du projet et leurs imports, puis les déclarations d'un fichier et leurs liens, puis la carte d'un théorème. Lire les imports ne valide aucun fichier.",
        ],
      },
      {
        id: 'phases',
        title: 'Pourquoi parle-t-on de « phases » ?',
        paragraphs: [
          "L'application a été construite par étapes vérifiées, appelées phases, chacune documentée dans docs/specifications/. La phase 0 posait les fondations encore actives aujourd'hui : détection réelle des binaires elan/lean/lake, pont local sécurisé (boucle locale, jeton éphémère), communication LSP avec diagnostics réels, et validation de faisabilité de l'extraction des buts via Lean RPC.",
          "Les phases suivantes ont ajouté l'extraction de preuves interactives (phase 1), les dépendances réelles et l'arbre de preuve par mvarId (phase 3), ainsi que l'assistant IA à modèles gratuits. C'est pourquoi la page d'accueil liste ces quatre garanties de fondation non plus comme un « périmètre de phase 0 » mais comme ce que l'application garantit, tout simplement : ce sont des invariant du produit, pas un jalon historique.",
        ],
      },
    ],
    library: {
      title: 'Bibliothèque Mathlib',
      subtitle:
        'Mathlib est la grande bibliothèque mathématique communautaire de Lean : des milliers de théorèmes vérifiés. Une fois le projet isolé mathlib-demo préparé, ils sont tous sur cet ordinateur : cherchez-en un ci-dessous ou partez des exemples choisis, puis rapatriez-le dans l’éditeur, où le vrai moteur Lean, avec Mathlib, le vérifie réellement.',
      statusTitle: 'Projet Mathlib (mathlib-demo)',
      stateReady: 'Mathlib prêt',
      stateBusy: 'Installation en cours',
      stateError: "Échec de l'installation",
      stateIncompatibleToolchain: 'Toolchain incompatible',
      stateNotCreated: 'Mathlib non installé',
      stateUnknown: 'État inconnu (bridge injoignable)',
      installButton: 'Installer Mathlib (~2 Go, une seule fois)',
      cancelButton: 'Annuler la préparation',
      installHint:
        "Téléchargement en cours (jusqu'à ~2 Go, une seule fois). La progression détaillée s'affiche dans l'onglet « Journaux techniques » de l'atelier.",
      incompatibleToolchainHint:
        'La version Lean locale ne correspond pas à la toolchain du projet mathlib-demo et elan est introuvable.',
      catalogProvenanceNote:
        'Catalogue pédagogique local d’exemples Mathlib. Chaque théorème est vérifié par le vrai moteur Lean 4 (#check) après rapatriement.',
      errorPrefix: 'Échec',
      pathLabel: 'Projet isolé',
      toolchainLabel: 'Toolchain',
      needMathlib:
        "Sans Mathlib installé, les théorèmes ci-dessous s'affichent, mais Lean ne peut pas encore les vérifier : installez la bibliothèque (une seule fois) pour rendre le rapatriement vérifiable.",
      domainsLabel: 'domaines',
      theoremsLabel: 'théorèmes',
      importButton: "Rapatrier dans l'éditeur",
      catalogFileNote:
        'Les théorèmes ci-dessous sont déjà rassemblés, prêts à l’emploi, dans le projet mathlib-demo :',
      openCatalogButton: 'Ouvrir les exemples',
      search: {
        title: 'Chercher dans tout Mathlib',
        placeholder: 'Nom ou mots : Nat.Prime.two_le, infinite primes, mul_comm…',
        hint: 'La recherche porte sur le nom, l’énoncé et la description de chaque déclaration (en anglais, comme dans Mathlib). Tous les mots doivent apparaître.',
        provenance:
          'Résultats lus dans les fichiers source de Mathlib déjà présents sur cet ordinateur : rien n’est téléchargé et Lean n’est pas sollicité. Le nom est déduit du texte ; seul Lean confirme qu’il existe, une fois le théorème rapatrié dans l’éditeur et synchronisé.',
        needMathlib: 'La recherche sera disponible une fois le projet Mathlib préparé.',
        indexing: 'Lecture des sources de Mathlib…',
        filesLabel: 'fichiers',
        unavailable: 'Les sources de Mathlib sont introuvables dans le projet mathlib-demo.',
        error: 'La lecture des sources de Mathlib a échoué. Consultez les journaux techniques.',
        noResult: 'Aucune déclaration ne contient tous ces mots.',
        indexedLabel: 'déclarations lues dans Mathlib',
        resultsLabel: 'résultats',
        resultLabel: 'résultat',
        shownLabel: 'affichés',
        refine: 'Ajoutez un mot pour affiner la recherche.',
        showSource: 'Voir la source',
        hideSource: 'Masquer la source',
        sourceLoading: 'Lecture du fichier…',
        sourceError: 'Source introuvable.',
        sourceTruncated: 'Extrait limité aux 40 premières lignes.',
        kinds: {
          theorem: 'théorème',
          lemma: 'lemme',
          def: 'définition',
          abbrev: 'abréviation',
          structure: 'structure',
          class: 'classe',
          inductive: 'type inductif',
          instance: 'instance',
        },
      },
      alphabet: {
        title: 'Index alphabétique des théorèmes',
        intro:
          'Tous les théorèmes de Mathlib, rangés par lettre puis par sujet. Le sujet est l’espace de noms qui contient directement le théorème : Nat.Prime.two_le est rangé sous P, dans « Prime », avec Int.Prime et les autres. Cliquez sur une lettre, puis sur un sujet.',
        needMathlib: 'L’index sera disponible une fois le projet Mathlib préparé.',
        lettersLabel: 'Lettres de l’index',
        otherLetter: 'Autres caractères',
        topicLabel: 'sujet',
        topicsLabel: 'sujets',
        theoremLabel: 'théorème',
        theoremsLabel: 'théorèmes',
        rootTopic: 'Sans espace de noms',
        rootHint:
          'Théorèmes qui ne sont dans aucun espace de noms (comme mul_comm), rangés par la première lettre de leur nom.',
        namespacesLabel: 'Espaces de noms réunis :',
        filterPlaceholder: 'Filtrer les sujets…',
        noTopic: 'Aucun sujet ne correspond.',
        searchTopic: 'Chercher « {topic} » dans tout Mathlib',
        showMore: 'Afficher la suite',
        shownOf: '{shown} sur {total} affichés',
        loading: 'Chargement…',
        error: 'La lecture de l’index a échoué. Consultez les journaux techniques.',
      },
      pattern: {
        title: 'Chercher par forme d’énoncé (avec Lean)',
        placeholder: 'Motif Lean, par ex. _ + _ = _ + _',
        hint: 'Écrivez la forme de la conclusion avec des trous : « _ » pour n’importe quelle expression, « ?a » pour une même expression répétée. C’est la commande #find de Mathlib, exécutée par la session Lean connectée.',
        examplesLabel: 'Exemples :',
        submit: 'Chercher avec Lean',
        needSession:
          'Pour chercher avec Lean, ouvrez le projet mathlib-demo (bouton « Ouvrir les exemples » ci-dessus), puis cliquez sur « Connecter Lean ».',
        provenance:
          'Réponses données par Lean lui-même : chaque énoncé est celui que Lean connaît. Lean s’arrête à 20 résultats.',
        running: 'Lean cherche…',
        firstRunNote:
          'la première recherche de la session prend plusieurs minutes (Lean examine toutes les déclarations), les suivantes quelques secondes.',
        resultsLabel: 'résultats trouvés par Lean',
        resultLabel: 'résultat trouvé par Lean',
        noResult: 'Lean n’a trouvé aucune déclaration de cette forme.',
        truncated: 'Lean s’arrête à 20 résultats : précisez le motif.',
        error: 'Recherche impossible : la session Lean ne répond pas.',
        leanErrors: 'Lean n’a pas pu chercher ce motif :',
      },
    },
    workflow: {
      title: 'Parcours guidé',
      collapseTip: 'Réduire le parcours guidé.',
      expandTip: 'Déplier le parcours guidé : les étapes restent suivies en arrière-plan.',
      statusDone: 'Terminé',
      statusActive: 'À faire maintenant',
      statusPending: 'À venir',
      goButton: 'Y aller',
      pageWelcome: "l'accueil",
      pageWorkbench: "l'espace de travail",
      pageLibrary: 'la bibliothèque',
      connectLabel: 'Connecter le moteur Lean',
      connectInstruction:
        'Cliquez sur « Connecter Lean » en haut à droite : le bridge démarre le serveur LSP (lake env lean --server) pour le projet.',
      connectSuccess: 'Validé quand la barre du haut affiche « Connecté à Lean 4 » en vert.',
      projectLabel: 'Ouvrir un projet',
      projectInstruction:
        "Comme dans un IDE, il faut d'abord un dossier de travail : depuis l'accueil, ouvrez le projet de démonstration, ou inspectez un dossier existant via « Espace de travail ».",
      projectSuccess:
        'Validé quand le panneau « Projet & Fichiers » de gauche liste les fichiers du projet.',
      contentLabel: 'Choisir un contenu à prouver',
      contentInstruction:
        "Sélectionnez un fichier .lean dans le panneau de gauche, ou importez un théorème depuis la page « Bibliothèque » (bouton « Rapatrier dans l'éditeur »).",
      contentSuccess: "Validé quand l'éditeur central affiche du code Lean éditable.",
      syncLabel: 'Synchroniser avec Lean',
      syncInstruction:
        "Modifiez le code si besoin puis cliquez sur « Synchroniser avec Lean » (bouton bleu au-dessus de l'éditeur) : c'est l'équivalent de « compiler » dans un IDE.",
      syncSuccess:
        "Validé quand l'onglet « Résultat de vérification » en bas affiche un statut à jour.",
      exploreLabel: 'Explorer la preuve',
      exploreInstruction:
        "Placez le curseur dans un théorème puis cliquez sur « Interroger état de preuve » : buts, hypothèses et graphe s'affichent à droite.",
      exploreSuccess:
        "Validé quand l'état de preuve (buts/hypothèses) s'affiche dans le panneau de droite.",
      resultLabel: 'Lire le résultat',
      resultInstruction:
        "Le verdict final est l'onglet « Résultat de vérification » en bas de l'écran : vert = vérifié par Lean 4, rouge = erreurs à corriger dans Diagnostics.",
      resultSuccessPending: 'En attente d’une synchronisation complète du document.',
      resultOk: 'Vérifié par Lean 4 : le document compile sans erreur.',
      resultError:
        "Lean a signalé des erreurs : ouvrez l'onglet « Diagnostics », corrigez, puis re-synchronisez.",
      stepActionTip:
        "Cliquez sur une étape pour y revenir : l'écran ou le champ à revalider est mis en évidence. Recliquez pour reprendre le suivi automatique.",
      autoMode: 'Reprendre le suivi automatique',
      dragTip: 'Glissez cet en-tête pour déplacer le panneau.',
    },
    flow: flowTranslations.fr,
    cockpit: cockpitTranslations.fr,
    projectCreation: projectCreationFr,
    guide: guideTranslations.fr,
    learn: learnTranslations.fr,
    screenTour: screenTourTranslations.fr,
    tooltips: {
      libOverview:
        'Catalogue curaté de théorèmes Mathlib réels, classés par domaine. Chaque théorème peut être rapatrié dans le projet mathlib-demo.',
      libStatus:
        "État du projet mathlib-demo dans votre espace de travail personnel. L'installation télécharge Mathlib une seule fois (~2 Go).",
      libPath:
        'Emplacement du projet isolé, en dehors du dépôt : vos fichiers personnels ne sont jamais touchés.',
      libToolchain: "Version exacte de Lean exigée par Mathlib ; elan l'installe automatiquement.",
      libImport:
        "Insère l'énoncé et un exemple d'utilisation du théorème dans l'éditeur du projet mathlib-demo, puis lance la synchronisation : Lean vérifie réellement le code.",
      libAccordion: 'Ouvre ou referme ce domaine du catalogue.',
      libSearch:
        'Cherche parmi toutes les déclarations de Mathlib présentes sur cet ordinateur. La première recherche lit les sources (quelques secondes).',
      libAlphabet:
        'Parcourt tous les théorèmes de Mathlib par ordre alphabétique de sujet, sans rien taper. Lu dans les sources présentes sur cet ordinateur.',
      libAlphabetTopic: 'Ouvre ou referme les théorèmes de ce sujet.',
      libAlphabetSearch:
        'Lance la recherche plein texte sur ce mot : elle trouve aussi les théorèmes rangés ailleurs, comme Nat.prime_two.',
      libPattern:
        'Cherche les théorèmes dont la conclusion a une forme donnée, avec la commande #find de Mathlib exécutée par Lean dans la session connectée. Les réponses viennent de Lean, pas du texte des sources.',
      libSearchImport:
        'Ajoute « #check @nom » à la fin du fichier ouvert du projet mathlib-demo et l’envoie à Lean : Lean affiche l’énoncé, ou une erreur si le nom n’existe pas.',
      libOpenCatalog:
        'Ouvre dans l’atelier le fichier qui contient tous ces théorèmes, avec un exemple d’utilisation pour chacun. Connectez Lean pour qu’il les vérifie. Ce fichier vous appartient : vos modifications ne sont enregistrées que si vous cliquez sur « Enregistrer ».',
      welcomeEnv:
        'Outils détectés sur votre machine par le vrai bridge : elan (versions de Lean), lean (le compilateur), lake (le gestionnaire de projet).',
      welcomeRefresh:
        'Relance la détection réelle des binaires et affiche les versions installées.',
      welcomeElan:
        'elan : le gestionnaire de versions de Lean. Il lit le fichier lean-toolchain du projet pour choisir la bonne version.',
      welcomeLean:
        "lean : le compilateur et vérificateur de preuves. C'est lui, et lui seul, qui certifie qu'un théorème est vrai.",
      welcomeLake:
        "lake : l'outil de construction des projets Lean. Il compile les fichiers et lance le serveur de langage.",
      welcomeAuthority:
        "Règle fondamentale : rien n'est « vérifié » tant que Lean n'a pas confirmé. Hors connexion, les exemples sont marqués statiques.",
      welcomeCapabilities:
        "Garanties de sécurité et d'honnêteté vérifiées par les tests du projet, actives en permanence.",
      welcomeOpenDemo:
        "Ouvre le projet de démonstration pré-approuvé (phase0-demo) et va à l'espace de travail. Aucun fichier personnel n'est modifié.",
      welcomeStart: "Va directement à l'espace de travail sans ouvrir de projet.",
      navWelcome: "Page d'accueil : état de l'environnement Lean et garanties de l'application.",
      navWorkbench: "L'atelier : éditeur Lean, état de preuve, arbre de preuve, assistant IA.",
      wbProjectSearch:
        "Recherche et ouvre un projet de l'espace de travail. Le projet isolé de démonstration reste toujours disponible.",
      wbProjectSave:
        "Écrit le contenu de l'éditeur dans le fichier du projet sur le disque (projet utilisateur approuvé uniquement ; le projet de démonstration reste non destructif). Rapatrier un théorème ou synchroniser avec Lean n'enregistre rien : seul ce bouton écrit le fichier.",
      wbProjectRename:
        "Renomme le dossier du projet dans l'espace de travail. Fermez d'abord la session Lean et l'approbation sera à refaire (chemin nouveau).",
      wbProjectDelete:
        'Supprime définitivement le dossier du projet et tous ses fichiers. Action irréversible, impossible pour le projet de démonstration.',
      navDocs:
        'Glossaire et encyclopédie Lean illustrée — pour les lecteurs qui ne connaissent pas Lean.',
      connectPrimary:
        "Démarre ou arrête une vraie session Lean (serveur LSP lancé via lake). La barre d'état passe à « Connecté à Lean 4 ».",
      wbProjectPanel:
        "Fichiers du projet ouvert. L'ouverture est non destructive : Lean ne tourne que sur des dossiers approuvés.",
      wbTrustBadge:
        "Statut de confiance du dossier (Workspace Trust) : approuvé = Lean peut l'exécuter ; non approuvé = lecture seule.",
      wbToolchain:
        'Version exacte de Lean demandée par le projet (fichier lean-toolchain), gérée par elan.',
      wbMathlib:
        'Mathlib : la grande bibliothèque mathématique de Lean. Absente ici : le projet démo est volontairement minimal.',
      wbReadOnly:
        "L'application n'écrit jamais dans vos fichiers : modifier le code se fait dans l'éditeur intégré, en mémoire.",
      wbFiles: "Fichiers .lean du projet. Cliquez pour ouvrir un fichier dans l'éditeur central.",
      wbFileEntry: 'Ouvre ce fichier et le synchronise avec le serveur Lean.',
      wbDeclarations:
        "Théorèmes et définitions du fichier, extraits du vrai serveur Lean (getDocumentSymbols) — pas d'analyse locale.",
      wbDeclarationEntry:
        'Sélectionne cette déclaration : la chronologie de preuve se limite alors à ce théorème.',
      wbCloseProject: 'Ferme le projet sans modifier aucun fichier.',
      wbExternalLabel:
        "Inspecter un dossier Lean personnel en lecture seule, s'il se trouve dans LEAN_WORKSPACE_ROOT.",
      wbExternalInput:
        "Chemin absolu du dossier à inspecter, à l'intérieur de la racine autorisée LEAN_WORKSPACE_ROOT.",
      wbExternalSubmit:
        'Ouvre le dossier en lecture seule après vérification du confinement des chemins.',
      edEditor:
        'Éditeur du document courant. En mode Edit le code est modifiable ; en mode View il est rendu mathématiquement.',
      edEdit:
        'Mode édition : le code est modifiable. Les diagnostics restent ceux du vrai Lean après synchronisation.',
      edView:
        'Mode lecture : rendu mathématique du code, clic sur une ligne pour y placer le curseur.',
      edReset: "Restaure le contenu d'origine du fichier du projet démo, en mémoire.",
      edSync:
        "Envoie le contenu de l'éditeur au vrai serveur Lean : diagnostics, symboles et états de preuve sont recalculés par le compilateur. Un import Mathlib peut prendre plusieurs minutes au premier lancement.",
      edVerifBadge:
        "Statut de vérification du document : vert = vérifié par Lean 4, rouge = erreurs. Cliquez pour ouvrir le détail en bas de l'écran.",
      edCursor:
        "Position du curseur (ligne:colonne). L'état de preuve est interrogé à cette position.",
      edVersion:
        'Version du document côté LSP, et « Enregistré » ou « Non enregistré » selon que le texte de l’éditeur est celui du fichier sur le disque.',
      edStaticNotice:
        "Aucune session Lean active : l'affichage est un exemple statique explicite, rien n'est présenté comme vérifié.",
      psPanel:
        'Tout ce que Lean renvoie à la position du curseur : buts, hypothèses, cible, arbre de preuve.',
      psEngine: 'État de la connexion au moteur Lean 4 et versions détectées.',
      psConnect: 'Démarre le serveur LSP de Lean (lake env lean --server) pour ce projet.',
      psDisconnect: 'Arrête proprement la session LSP.',
      psRefreshEnv: 'Revérifie les binaires elan/lean/lake installés.',
      psTabState:
        'État courant : les buts et hypothèses renvoyés par Lean à la position du curseur.',
      psTabFlow:
        "Graphe de preuve : la chronologie des tactiques et l'arbre des sous-buts (branches cliquables).",
      psQueryState:
        'Interroge Lean à la position du curseur : buts, hypothèses, cible — données réelles du moteur.',
      psExtractTimeline: 'Extrait la chronologie complète de la preuve du théorème sélectionné.',
      aiPanel:
        'Assistant pédagogique propulsé par un modèle gratuit OpenRouter. Vulgarise, ne vérifie jamais.',
      aiExplain:
        "Demande à l'IA une explication du but et de la tactique courante. Le texte reste une proposition, jamais une confirmation formelle.",
      btDiagnostics:
        'Erreurs et avertissements renvoyés par le compilateur Lean sur le fichier, à chaque synchronisation.',
      btVerification:
        "Synthèse de la vérification : statut, autorité (Lean 4 ou aucune), compteurs d'erreurs.",
      btLogs: 'Journal technique du bridge : connexions, requêtes LSP, erreurs de transport.',
      btVerifStatus:
        'Statut de vérification global : « vérifié par Lean » uniquement si le compilateur a validé le document.',
      stLanguage: "Langue de l'interface (français ou anglais).",
      stTheme: "Thème clair ou sombre de l'interface.",
      stGuidedWorkflow:
        'Affiche ou masque le panneau « Parcours guidé » en bas à droite. Il est masqué par défaut ; votre choix est mémorisé.',
      stEndpoint:
        "Adresse du bridge local (127.0.0.1 uniquement). Le bridge relaie l'interface vers le serveur Lean.",
      stSecurity:
        "Le bridge n'écoute que sur la boucle locale, avec un jeton de session éphémère : aucune exposition réseau.",
      stSystem:
        "Diagnostic des outils Lean installés (elan, lean, lake) et garanties techniques de l'application. En cas d'outil manquant, suivez les instructions de la section.",
      stTechnical:
        "Synthèse technique de l'étude de faisabilité du protocole LSP de Lean 4 (read-only, purement informative).",
      stAiSection:
        "Configuration de l'assistant pédagogique : clé API OpenRouter et modèle gratuit.",
      stAiKey:
        "Votre clé personnelle OpenRouter (sk-or-…). Elle reste en mémoire du bridge, jamais écrite sur disque ni renvoyée par l'API.",
      stAiModel:
        "Modèle utilisé pour les explications. Seuls les modèles gratuits (suffixe :free) sont proposés — aucun appel payant n'est possible.",
      stAiSave:
        'Applique la configuration IA en mémoire du bridge. Le statut passe à « configuré ».',
      tbTheme: 'Bascule entre thème clair et sombre.',
      tbTour: 'Rejoue la visite guidée : parcours commenté, avec démo automatique des actions.',
      tbScreenHelp:
        'Présente en quelques étapes les éléments de l’écran affiché, en les mettant en évidence.',
      stScreenTourPrompts:
        'À la première visite de chaque écran, une petite carte propose de le découvrir. Désactivez-la si vous connaissez déjà l’application ; le bouton « Aide de cet écran » reste disponible.',
      tbSettings: 'Ouvre les paramètres : langue, thème, bridge, assistant IA.',
      tbLocale: 'Bascule de langue FR/EN.',
      navExplorer:
        'Carte interactive d’un théorème : buts, tactiques et verdict observés par Lean.',
      navLearn:
        'Les Fondamentaux de Lean : un tutoriel progressif, avec exemples vérifiés par Lean et exercices corrigés.',
      navGuides:
        'Guides de mise en œuvre pour les cas qui demandent une préparation avant que Lean puisse vérifier, comme une preuve issue d’un grand projet externe.',
      navLibrary:
        'Bibliothèque Mathlib : catalogue de théorèmes réels à rapatrier et vérifier par Lean.',
      fileConfigLakefile:
        "Fichier de configuration du build (TOML) : déclare les cibles de compilation et les dépendances comme Mathlib. Ce n'est pas du code Lean : Lean ne l'exécute pas.",
      fileConfigToolchain:
        "Épingle la version exacte de Lean utilisée par le projet ; elan l'installe automatiquement. Ce n'est pas du code Lean : Lean ne l'exécute pas.",
      fileConfigManifest:
        "Liste figée des dépendances téléchargées par lake (générée automatiquement). Ce n'est pas du code Lean : Lean ne l'exécute pas.",
      fileConfigGeneric:
        'Fichier de paramètres du projet : non exécuté par Lean. Sélectionnez un fichier .lean pour écrire et vérifier du code.',
      fileConfigNoticeTitle: 'Fichier de paramètres — non exécutable par Lean',
      fileConfigNoticeBody:
        "Ce fichier décrit le projet (build, version de Lean, dépendances) : le moteur Lean ne le compile pas et aucun état de preuve n'en est extrait. Sélectionnez un fichier .lean dans la liste pour coder et vérifier.",
    },
  },
  en: {
    appName: 'Lean Visual Lab',
    phaseLabel: 'Lean 4 · Validation maps and proof cockpit',
    nav: {
      welcome: 'Welcome',
      workbench: 'Workbench',
      documentation: 'Documentation',
      library: 'Library',
      guides: 'Guides',
      learn: 'Fundamentals',
      explorer: 'Explorer',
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
      saveDocument: 'Save',
      renameProject: 'Rename',
      deleteProject: 'Delete',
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
        'A workbench connecting a real Lean 4 toolchain, the LSP JSON-RPC protocol, and a strict data model separating formal engine authority from pedagogical notes.',
      docsLink: 'New to Lean? Open the Documentation: glossary and illustrated encyclopedia.',
      authorityRuleTitle: 'Formal Authority Rule',
      authorityRuleBody:
        'Lean 4 remains the sole authority allowed to confirm proof validity. When no engine is connected, formal verification is never simulated and sample data is explicitly labeled "Static example".',
      environmentSummaryTitle: 'Detected Local Environment Status',
      capabilitiesTitle: 'What this application guarantees',
      capabilityItems: [
        'Real detection of elan, lean, and lake binaries without modifying existing user projects.',
        'Security-hardened local bridge (loopback-only default, ephemeral session token, strict path confinement).',
        'Standard LSP JSON-RPC synchronization with real document diagnostics.',
        'Technical feasibility spike for goal extraction via $/lean/plainGoal and Lean RPC.',
      ],
      startButton: 'Open Workbench',
      environmentIssueTitle: 'Lean is not yet operational on this computer',
      environmentIssueBody:
        'A required tool (elan, lean, or lake) could not be found. Open Settings (button in the top right): the "System status" section details what is missing and how to install it. Once installed, click "Check environment" in that section.',
      environmentIssueAction: 'Open settings',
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
      configBadge: 'config',
      noProjectTitle: 'No Lean project open',
      noProjectDescription:
        'Open the isolated demonstration project to inspect Lean source files and test LSP communication without modifying personal projects.',
      isolatedDemoBadge: 'Isolated demo project',
      workspaceHeading: 'Workspace projects',
      searchPlaceholder: 'Search projects…',
      noResults: 'No project found',
      activeProjectBadge: 'open',
      renamePrompt: 'New project name:',
      renameModalTitle: 'Rename project',
      renameModalDescription:
        'The project folder will be renamed inside the workspace. Any active Lean session will be closed if needed and workspace trust must be approved again.',
      renameCurrentLabel: 'Current name',
      renameInvalidError:
        'Invalid name: avoid path separators, leading dots, or names longer than 128 characters.',
      deleteConfirm:
        'Permanently delete project "{name}" and all its files? This action cannot be undone.',
      deleteModalTitle: 'Permanently delete project?',
      deleteWarningTitle: 'Irreversible deletion on disk',
      toolchainLabel: 'Toolchain',
      requestedToolchain: 'Lean requested by the project:',
      mathlibLabel: 'Mathlib',
      mathlibPresent: 'Detected',
      mathlibAbsent: 'Absent (minimal project)',
      technicalDetails: 'Technical details',
      filesHeading: 'Project files',
      readOnlyNote:
        'Non-destructive inspection: existing project files are never altered automatically.',
      newFile: {
        button: 'New file',
        label: 'Path of the new file',
        placeholder: 'Folder/MyFile.lean',
        create: 'Create',
        cancel: 'Cancel',
        hint: 'Letters, digits and “_”, starting with a letter; the folder must already exist. An existing file is never replaced.',
        mathlibHint: 'The project contains Mathlib: the file will start with “import Mathlib”.',
        demo: 'The demo project is protected: open a workspace project to create a file.',
        untrusted: 'Approve the project first to create a file in it.',
        invalid: 'Invalid name: use for instance MathlibDemo/MyTheorems.lean.',
        exists: 'A file with this name already exists: choose another name.',
        folderMissing: 'This folder does not exist in the project.',
        created: 'File “{file}” created and opened.',
      },
    },
    editor: {
      staticExampleTitle: 'Static example — Lean engine offline',
      staticExampleNotice:
        'This code is the file on disk. Without an active Lean session, no formal compilation or proof checking is performed.',
      cursorLabel: 'Cursor',
      versionLabel: 'Version',
      unsavedChanges: 'Not saved',
      synced: 'Saved',
      noFileSelected: 'Select a Lean file from the project panel.',
      modeEdit: 'Edit',
      modeView: 'View',
    },
    unsaved: {
      badge: 'Not saved',
      badgeTip:
        'The editor text differs from the file on disk. “Sync with Lean” has it checked without saving it; “Save” writes it to the file.',
      savedLabel: 'Saved',
      fileMark: 'changed, not saved',
      fileSavedMark: 'saved on disk',
      diskChanged:
        '{file} was changed on disk, outside the application. The editor still shows the previous version, and that is what Lean checks.',
      diskChangedUnsaved:
        '{file} was changed on disk, outside the application, while the editor has unsaved changes. Reloading drops them; keeping the editor version then saving overwrites the one on disk.',
      reloadFromDisk: 'Reload from disk',
      keepEditorVersion: 'Keep the editor version',
      importNotice:
        '“{name}” was added at the end of {file}. Lean checks it, but the file is not saved yet: click “Save” to keep it.',
      dismiss: 'Close this message',
      modalTitle: 'Unsaved changes',
      modalBody:
        'The file {file} was changed in the editor and is not saved. If you go on without saving, these changes will be lost.',
      modalBodyClosing:
        'The file {file} was changed in the editor and is not saved. If you close without saving, these changes will be lost.',
      modalReadOnly: 'The demonstration project is read-only: its files cannot be saved.',
      save: 'Save and continue',
      discard: 'Continue without saving',
      saveAndClose: 'Save and close',
      discardAndClose: 'Close without saving',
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
      noGoalAtCursor:
        'Lean reports no goal (tactic or term) at the cursor position. Place the cursor inside a proof.',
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
      subexprStale: 'Stale — move cursor or resync document',
      disclosureLabel: 'Detail',
      disclosureLevels: {
        discovery: 'Discovery',
        intermediate: 'Intermediate',
        expert: 'Expert',
      },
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
      checkingProgress: 'Checking in Lean 4 · L{line}/{total}',
      not_verified: 'Not verified',
      engine_unavailable: 'Lean engine unavailable — Not verified',
      unknown: 'Unknown status',
      authorityLabel: 'Authority',
      authorityLean4: 'Lean 4 Engine',
      authorityNone: 'No formal authority',
      timeoutNotice:
        'Lean verification did not complete within 3 minutes (large Mathlib imports can take a while, but the engine appears stuck). Check the technical logs, then run "Sync with Lean" again.',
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
      guidedWorkflowLabel: 'Guided workflow',
      guidedWorkflowShown: 'Shown',
      guidedWorkflowHidden: 'Hidden',
      screenTourPromptsLabel: 'Help on the first visit of a screen',
      screenTourPromptsShown: 'Offered',
      screenTourPromptsHidden: 'Off',
      screenTourReset: 'Offer the help again on every screen',
      screenTourResetDone: 'The help will be offered again on the next visit of each screen.',
      bridgeUrlLabel: 'Local Lean Bridge endpoint',
      securityNote:
        'The Lean Bridge service accepts only authenticated local requests using an in-memory ephemeral session token and rejects external origins.',
      systemSectionTitle: 'System status',
      systemSectionDescription:
        'Lean tools detected on this computer and technical guarantees of the application. If a tool is missing, install elan (the official Lean 4 manager, see lean-lang.org), restart the application, then click "Check environment" below.',
      technicalSectionTitle: 'Technical information: feasibility & protocol',
      updateSectionTitle: 'Application updates',
      updateVersionLabel: 'Installed version',
      updateChecking: 'Checking the latest published version…',
      updateAvailableLabel: 'New version available:',
      updateUpToDate: 'You are using the latest published version.',
      updateAhead: 'This version is newer than the latest published release.',
      updateCheckFailed:
        'Could not check for updates. Check your connection and, on desktop, that GitHub CLI is installed and signed in (gh auth login); you can also open the releases page.',
      updateCheckButton: 'Check for updates',
      updateCheckingButton: 'Checking…',
      updateDownloadButton: 'Open downloads',
      updateDownloadHelp:
        'From the official releases page, download the .deb and its .sha256 file, verify it, then install it on Debian/Ubuntu with:',
      updateBannerTitle: 'A new version of Lean Visual Lab is available:',
      updateOpenFailed:
        'The page could not be opened automatically. Copy this link into a browser:',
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
    widgets: {
      title: 'Lean widgets',
      intro:
        'Content produced by Lean code at the cursor. The app draws its data without running the JavaScript of the libraries. It is not a verdict on the proof.',
      component: 'Interactive component not shown',
      needsCode:
        'This widget needs its own JavaScript, which the app does not run. It is shown in VS Code.',
      omissions: {
        component: 'An interactive component is not shown: it needs its JavaScript.',
        'external-resource': 'A picture or a media is not loaded.',
        interaction: 'Links, buttons and actions are inactive.',
        'unknown-content': 'A part of the content or of its styling is not supported.',
        'too-large': 'Widget too large: its end is not shown.',
      },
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
      transmittedFieldsLabel: 'Data sent to OpenRouter',
      transmittedFieldsValue:
        'theorem name, focused Lean snippet, current line, goal, hypotheses (up to 10), Lean diagnostics (up to 5), verification status, language',
      expandHint: 'Open to view details and AI explanation',
      collapseHint: 'Collapse AI assistant',
      readyBadge: 'Explanation ready',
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
      openGoalsCount: '{count} goal|{count} goals',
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
      beforeTacticHint: 'Goal state before tactic executes',
      keyboardNavHint: 'Keys: ←/→ or ↑/↓, Home/End',
      zoomOut: 'Zoom out',
      zoomIn: 'Zoom in',
      zoomReset: 'Reset zoom',
      collapseBranch: 'Collapse branch',
      expandBranch: 'Expand branch',
      compactModeLabel: 'Compact view',
      heuristicParentBadge: 'positional parent',
      activePathLabel: 'Active path',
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
    docs: {
      title: 'Documentation',
      subtitle:
        'Every Lean 4 and app-specific term explained without prerequisites: a glossary first, then an encyclopedia illustrated with the theorems of the demo project.',
      glossaryTab: 'Glossary',
      encyclopediaTab: 'Lean encyclopedia',
      searchPlaceholder: 'Search a term…',
      codeCaption: 'Example — demo project',
    },
    glossary: [
      {
        id: 'lean4',
        term: 'Lean 4',
        definition:
          'A programming language and proof assistant. You write mathematical statements and proofs in it, and its kernel mechanically checks that every proof is correct — with no trust in the human who wrote it.',
      },
      {
        id: 'theorem',
        term: 'Theorem',
        definition:
          'A mathematical statement introduced by the `theorem` keyword, followed by its proof. Example: `theorem add_zero_demo (n : Nat) : n + 0 = n := by rfl` states that for every natural number n, n + 0 = n.',
      },
      {
        id: 'proof',
        term: 'Proof',
        definition:
          "The sequence of instructions that convinces Lean a theorem holds. It is written after `:= by` (tactic mode) or directly as a term. A proof accepted by Lean's kernel is mechanically checked: that is the formal guarantee.",
      },
      {
        id: 'tactic',
        term: 'Tactic',
        definition:
          'An instruction that transforms the goal — one small reasoning step. Examples: `rfl` ("both sides are the same by definition"), `intro` ("take an arbitrary case"), `exact h` ("hypothesis h suffices"). The proof is done when nothing is left to prove.',
      },
      {
        id: 'goal',
        term: 'Goal',
        definition:
          'What still has to be proved at a given moment, displayed like `n + 0 = n`. The "Proof state" panel shows the goals Lean actually returned at the cursor position.',
      },
      {
        id: 'hypothesis',
        term: 'Hypothesis',
        definition:
          'What is assumed in the proof context. In `theorem implication_demo (P Q : Prop) (hP : P) : P → Q → P`, `hP : P` is a named hypothesis: "we know P holds".',
      },
      {
        id: 'propNat',
        term: 'Prop / Nat',
        definition:
          '`Prop` is the type of logical propositions; `Nat` is the type of natural numbers 0, 1, 2…. Lean is a typed language: every object has a type, which removes ambiguity from statements.',
      },
      {
        id: 'mvarId',
        term: 'mvarId (metavariable)',
        definition:
          "Lean's internal identifier of a proof goal. When a tactic like `constructor` splits a goal into two subgoals, each keeps its own mvarId — this is what the app uses to draw a proof tree faithful to the engine.",
      },
      {
        id: 'rfl',
        term: 'rfl (reflexivity)',
        definition:
          'Tactic closing a goal whose two sides are the same thing by definition. `n + 0 = n` is proved by `rfl` because adding zero on the right is defined as doing nothing.',
      },
      {
        id: 'intro',
        term: 'intro',
        definition:
          'Tactic that "opens" an implication: to prove `P → Q`, `intro hP` assumes P holds and names it hP. In the demo project, `implication_demo` starts with `intro hP hQ`.',
      },
      {
        id: 'exact',
        term: 'exact',
        definition:
          'Tactic that closes a goal by providing exactly the requested proof: `exact hP` finishes the branch when the goal is P and hypothesis hP is available.',
      },
      {
        id: 'apply',
        term: 'apply',
        definition:
          'Tactic that reduces the goal using an existing theorem: `apply hPQ` turns the goal `Q` into `P` when `hPQ : P → Q`. modus_ponens_demo uses it.',
      },
      {
        id: 'rw',
        term: 'rw (rewrite)',
        definition:
          'Rewriting tactic: `rw [Nat.zero_add]` replaces `0 + n` with `n` in the goal, using the standard-library theorem. It is the workhorse for equations.',
      },
      {
        id: 'constructor',
        term: 'constructor',
        definition:
          'Tactic that decomposes a proof along the structure of the statement. For `P ∧ Q` ("P and Q"), `constructor` produces two subgoals: prove P, then prove Q — the and_intro_demo theorem of the demo project.',
      },
      {
        id: 'lsp',
        term: 'LSP (Language Server Protocol)',
        definition:
          "Standard protocol between an editor and a language server. This app speaks LSP with Lean's real server (`lake env lean --server`): document synchronization, diagnostics, symbols, definitions.",
      },
      {
        id: 'lean-rpc',
        term: 'Lean RPC ($/lean/*)',
        definition:
          'Lean-specific protocol extensions (`$/lean/plainGoal`, `$/lean/rpc/call`…) exposing rich information: interactive goals, floating messages, subexpression inspection. The app prefers them before any fallback.',
      },
      {
        id: 'elan',
        term: 'elan',
        definition:
          "Lean's version manager: it installs and selects the right toolchain (read from lean-toolchain).",
      },
      {
        id: 'lake',
        term: 'lake',
        definition:
          "Lean's build tool: it compiles files, manages dependencies and starts the language server (`lake env lean --server`).",
      },
      {
        id: 'lakefile',
        term: 'Lakefile',
        definition:
          "A Lean project's configuration file (like package.json): project name, dependencies, build targets.",
      },
      {
        id: 'mathlib',
        term: 'Mathlib',
        definition:
          "Lean's large community mathematical library (thousands of theorems). The demo project does not depend on it (minimal project); `Nat.zero_add` comes from the base standard library.",
      },
      {
        id: 'diagnostic',
        term: 'Diagnostic',
        definition:
          'Message returned by Lean at a precise file position: error (red), warning (amber), information. They come from the real compiler, never from local parsing.',
      },
      {
        id: 'workspace-trust',
        term: 'Workspace Trust',
        definition:
          "The app's security mechanism: Lean only starts on an approved folder. The demo project is pre-approved and isolated — no user file is modified.",
      },
      {
        id: 'bridge',
        term: 'Bridge',
        definition:
          'The small local server (Node.js) connecting the UI to the Lean engine: loopback only, ephemeral session token, confined paths.',
      },
      {
        id: 'ai-proposal',
        term: 'AI proposal (origin ai-proposal)',
        definition:
          'Pedagogical text generated by a free language model (OpenRouter). Always displayed with the "never a formal confirmation" warning: only Lean 4 can confirm proof validity.',
      },
      ...learnGlossary.en,
    ],
    encyclopedia: [
      {
        id: 'what-is-lean',
        title: 'What is Lean?',
        paragraphs: [
          'Lean is both a programming language and a "proof assistant": software in which you write mathematical statements and proofs, and whose kernel mechanically checks every step. Unlike a calculator or a spreadsheet, Lean does not merely compute a result: it certifies that a reasoning is correct, with no human intuition in the validation loop.',
          'Concretely, a Lean project is a folder containing `.lean` files (the Lakefile describes the project, lake builds it, elan manages the version). This application drives a real Lean environment installed on your machine: it never simulates its behavior.',
        ],
      },
      {
        id: 'first-theorem',
        title: 'What does a theorem look like?',
        paragraphs: [
          'Here is the first theorem of the demo project, line by line. The statement is trivial — adding zero changes nothing — but the structure is exactly that of the deepest theorems.',
        ],
        code: 'theorem add_zero_demo (n : Nat) :\n    n + 0 = n := by\n  rfl',
        codeCaption:
          '"theorem" opens the statement; (n : Nat) declares the variable; `n + 0 = n` is what must be proved; `:= by` enters tactic mode; `rfl` closes the proof in one step.',
      },
      {
        id: 'tactics',
        title: 'What is a tactic?',
        paragraphs: [
          'A tactic proof is like a game: Lean shows one or more goals to prove, and each tactic transforms them. The proof is finished when the goal list is empty — in the app, the final node of the tree then appears "closed".',
          'Three families cover most of it: opening statements (`intro`), splitting them (`constructor`, `apply`), and closing them (`rfl`, `exact`, `rw`). The second theorem of the demo project combines the first two families:',
        ],
        code: 'theorem implication_demo (P Q : Prop) :\n    P → Q → P := by\n  intro hP\n  intro hQ\n  exact hP',
        codeCaption:
          '"For all P and Q, if P holds and Q holds, then P holds." Assume hP then hQ (intro), and hypothesis hP suffices to conclude (exact).',
      },
      {
        id: 'branches',
        title: 'A goal that splits: the proof tree',
        paragraphs: [
          'Some statements are proved by cases. To prove `P ∧ Q` ("P and Q"), you must prove P, then Q: the `constructor` tactic therefore creates two distinct subgoals, each with its own internal identifier (mvarId).',
          'The app builds the proof tree from what the Lean engine actually returns: one branch per subgoal, its birth and its closure at the step where a tactic solves it. Click a branch in the "Proof graph" tab to see its goal.',
        ],
        code: 'theorem and_intro_demo (P Q : Prop) (hP : P) (hQ : Q) :\n    P ∧ Q := by\n  constructor\n  exact hP\n  exact hQ',
        codeCaption:
          '`constructor` splits the goal into two branches (left: P, right: Q); each `exact` closes one branch.',
      },
      {
        id: 'how-verification',
        title: 'How does Lean verify, and what does this app guarantee?',
        paragraphs: [
          'When a document is synchronized, the app sends it to the real Lean server through LSP. Lean compiles the file and returns: diagnostics (errors, warnings), document symbols, and at the cursor position the full proof state — goals, hypotheses, target. Every displayed datum carries its origin: "lean-lsp" when it comes from the engine, "static example" when Lean is not connected.',
          'The authority rule is therefore simple: Lean 4 alone confirms anything. The UI never guesses a proof state, and static pedagogical annotations are explicitly marked as unverified.',
        ],
      },
      {
        id: 'ai',
        title: 'What about the AI assistant?',
        paragraphs: [
          'The "Pedagogical assistant" panel sends the current context — goal, hypotheses, tactic — exactly as Lean returned it, to a free OpenRouter model, and displays the resulting explanation. That text is a pedagogical proposal, never a proof: it is marked origin "ai-proposal", formally unverified, with a permanently visible warning.',
          'In short: Lean verifies, the AI explains. If the AI contradicts Lean, Lean is right.',
        ],
      },
      {
        id: 'validation-flow',
        title: 'Reading a validation map',
        paragraphs: [
          'The "Explorer" page shows the path of a theorem: the goals to prove, the tactics that close or replace them, then Lean\'s verdict. Goals and tactics are those the Lean server reports for the displayed version of the file; a relation only appears when two observed states justify it, and clicking it gives the reason.',
          '"Validated" means Lean finished processing this version and reports no error in the declaration, no "sorry", and no problem in the earlier declarations of the file. The kernel check and the list of axioms used are not reported separately by the server: the map marks them "not observable".',
          'The "Analyse dependencies" button completes the map: Lean checks the file a second time, then tells what the statement and the proof use, and the axioms. A theorem without errors may rely on a "sorry" hidden in another file: it then goes from "Validated" to "Warning".',
          'The "Project › File › Element" trail changes level: the files of the project and their imports, then the declarations of a file and their links, then the map of a theorem. Reading imports validates no file.',
        ],
      },
      {
        id: 'phases',
        title: 'Why do we talk about "phases"?',
        paragraphs: [
          'The app was built in verified steps, called phases, each documented in docs/specifications/. Phase 0 laid the foundations still active today: real detection of the elan/lean/lake binaries, the secured local bridge (loopback, ephemeral token), LSP communication with real diagnostics, and the feasibility validation of goal extraction via Lean RPC.',
          'Later phases added interactive proof extraction (phase 1), real dependencies and the mvarId proof tree (phase 3), plus the free-model AI assistant. That is why the home page lists those four foundational guarantees no longer as a "phase 0 scope" but simply as what the application guarantees: they are product invariants, not a historical milestone.',
        ],
      },
    ],
    library: {
      title: 'Mathlib library',
      subtitle:
        "Mathlib is Lean's large community mathematical library: thousands of verified theorems. Once the isolated mathlib-demo project is prepared, they are all on this computer: search for one below or start from the chosen examples, then import it into the editor, where the real Lean engine, with Mathlib, actually verifies it.",
      statusTitle: 'Mathlib project (mathlib-demo)',
      stateReady: 'Mathlib ready',
      stateBusy: 'Installation in progress',
      stateError: 'Installation failed',
      stateIncompatibleToolchain: 'Incompatible toolchain',
      stateNotCreated: 'Mathlib not installed',
      stateUnknown: 'Unknown state (bridge unreachable)',
      installButton: 'Install Mathlib (~2 GB, once)',
      cancelButton: 'Cancel setup',
      installHint:
        'Download in progress (up to ~2 GB, once). Detailed progress appears in the workbench\'s "Technical logs" tab.',
      incompatibleToolchainHint:
        'Installed Lean version differs from the mathlib-demo toolchain and elan was not found.',
      catalogProvenanceNote:
        'Local curated Mathlib examples catalog. Each theorem is verified by the real Lean 4 engine (#check) after import.',
      errorPrefix: 'Failure',
      pathLabel: 'Isolated project',
      toolchainLabel: 'Toolchain',
      needMathlib:
        'Without Mathlib installed, the theorems below are displayed but Lean cannot verify them yet: install the library (once) to make imports verifiable.',
      domainsLabel: 'domains',
      theoremsLabel: 'theorems',
      importButton: 'Import into the editor',
      catalogFileNote:
        'The theorems below are already gathered, ready to use, in the mathlib-demo project:',
      openCatalogButton: 'Open the examples',
      search: {
        title: 'Search all of Mathlib',
        placeholder: 'Name or words: Nat.Prime.two_le, infinite primes, mul_comm…',
        hint: 'The search covers the name, the statement and the description of each declaration (in English, as in Mathlib). All words must appear.',
        provenance:
          'Results read from the Mathlib source files already on this computer: nothing is downloaded and Lean is not involved. The name is deduced from the text; only Lean confirms that it exists, once the theorem is imported into the editor and synced.',
        needMathlib: 'The search becomes available once the Mathlib project is prepared.',
        indexing: 'Reading the Mathlib sources…',
        filesLabel: 'files',
        unavailable: 'The Mathlib sources cannot be found in the mathlib-demo project.',
        error: 'Reading the Mathlib sources failed. See the technical logs.',
        noResult: 'No declaration contains all these words.',
        indexedLabel: 'declarations read from Mathlib',
        resultsLabel: 'results',
        resultLabel: 'result',
        shownLabel: 'shown',
        refine: 'Add a word to narrow the search.',
        showSource: 'Show the source',
        hideSource: 'Hide the source',
        sourceLoading: 'Reading the file…',
        sourceError: 'Source not found.',
        sourceTruncated: 'Excerpt limited to the first 40 lines.',
        kinds: {
          theorem: 'theorem',
          lemma: 'lemma',
          def: 'definition',
          abbrev: 'abbreviation',
          structure: 'structure',
          class: 'class',
          inductive: 'inductive type',
          instance: 'instance',
        },
      },
      alphabet: {
        title: 'Alphabetical index of theorems',
        intro:
          'All the Mathlib theorems, filed by letter then by topic. The topic is the namespace that directly contains the theorem: Nat.Prime.two_le is filed under P, in “Prime”, with Int.Prime and the others. Click a letter, then a topic.',
        needMathlib: 'The index will be available once the Mathlib project is prepared.',
        lettersLabel: 'Index letters',
        otherLetter: 'Other characters',
        topicLabel: 'topic',
        topicsLabel: 'topics',
        theoremLabel: 'theorem',
        theoremsLabel: 'theorems',
        rootTopic: 'No namespace',
        rootHint:
          'Theorems that are in no namespace (such as mul_comm), filed by the first letter of their name.',
        namespacesLabel: 'Namespaces gathered:',
        filterPlaceholder: 'Filter the topics…',
        noTopic: 'No topic matches.',
        searchTopic: 'Search “{topic}” in all of Mathlib',
        showMore: 'Show more',
        shownOf: '{shown} of {total} shown',
        loading: 'Loading…',
        error: 'Reading the index failed. See the technical logs.',
      },
      pattern: {
        title: 'Search by statement shape (with Lean)',
        placeholder: 'Lean pattern, e.g. _ + _ = _ + _',
        hint: 'Write the shape of the conclusion with holes: “_” for any expression, “?a” for the same expression repeated. This is Mathlib’s #find command, run by the connected Lean session.',
        examplesLabel: 'Examples:',
        submit: 'Search with Lean',
        needSession:
          'To search with Lean, open the mathlib-demo project (“Open the examples” button above), then click “Connect Lean”.',
        provenance:
          'Answers given by Lean itself: each statement is the one Lean knows. Lean stops at 20 results.',
        running: 'Lean is searching…',
        firstRunNote:
          'the first search of the session takes several minutes (Lean examines every declaration), the next ones a few seconds.',
        resultsLabel: 'results found by Lean',
        resultLabel: 'result found by Lean',
        noResult: 'Lean found no declaration of this shape.',
        truncated: 'Lean stops at 20 results: refine the pattern.',
        error: 'Search failed: the Lean session does not answer.',
        leanErrors: 'Lean could not search this pattern:',
      },
    },
    workflow: {
      title: 'Guided workflow',
      collapseTip: 'Collapse the guided workflow.',
      expandTip: 'Expand the guided workflow: steps keep being tracked in the background.',
      statusDone: 'Done',
      statusActive: 'Do this now',
      statusPending: 'Upcoming',
      goButton: 'Go',
      pageWelcome: 'the home page',
      pageWorkbench: 'the workbench',
      pageLibrary: 'the library',
      connectLabel: 'Connect the Lean engine',
      connectInstruction:
        'Click "Connect Lean" at the top right: the bridge starts the LSP server (lake env lean --server) for the project.',
      connectSuccess: 'Confirmed when the top bar shows "Connected to Lean 4" in green.',
      projectLabel: 'Open a project',
      projectInstruction:
        'Like in an IDE, you first need a working folder: from the home page, open the demo project, or inspect an existing folder via the workbench.',
      projectSuccess: 'Confirmed when the left "Project & Files" panel lists the project files.',
      contentLabel: 'Pick content to prove',
      contentInstruction:
        'Select a .lean file in the left panel, or import a theorem from the "Library" page ("Import into the editor" button).',
      contentSuccess: 'Confirmed when the central editor shows editable Lean code.',
      syncLabel: 'Sync with Lean',
      syncInstruction:
        'Edit the code if needed then click "Sync with Lean" (blue button above the editor): this is the IDE equivalent of "build".',
      syncSuccess:
        'Confirmed when the "Verification result" tab at the bottom shows an up-to-date status.',
      exploreLabel: 'Explore the proof',
      exploreInstruction:
        'Place the cursor inside a theorem then click "Query proof state": goals, hypotheses and the graph appear on the right.',
      exploreSuccess: 'Confirmed when the proof state (goals/hypotheses) shows in the right panel.',
      resultLabel: 'Read the result',
      resultInstruction:
        'The final verdict is the "Verification result" tab at the bottom: green = verified by Lean 4, red = errors to fix in Diagnostics.',
      resultSuccessPending: 'Waiting for a full document sync.',
      resultOk: 'Verified by Lean 4: the document compiles without errors.',
      resultError:
        'Lean reported errors: open the "Diagnostics" tab, fix the code, then sync again.',
      stepActionTip:
        'Click a step to go back to it: the screen or field to validate again is highlighted. Click again to resume automatic tracking.',
      autoMode: 'Resume automatic tracking',
      dragTip: 'Drag this header to move the panel.',
    },
    flow: flowTranslations.en,
    cockpit: cockpitTranslations.en,
    projectCreation: projectCreationEn,
    guide: guideTranslations.en,
    learn: learnTranslations.en,
    screenTour: screenTourTranslations.en,
    tooltips: {
      libOverview:
        'Curated catalog of real Mathlib theorems, grouped by domain. Each theorem can be imported into the mathlib-demo project.',
      libStatus:
        'State of the mathlib-demo project in your personal workspace. Installation downloads Mathlib once (~2 GB).',
      libPath:
        'Location of the isolated project, outside the repository: your personal files are never touched.',
      libToolchain: 'The exact Lean version required by Mathlib; elan installs it automatically.',
      libImport:
        'Inserts the theorem statement and a usage example into the mathlib-demo editor, then syncs: Lean actually verifies the code.',
      libAccordion: 'Opens or closes this catalog domain.',
      libSearch:
        'Searches all the Mathlib declarations on this computer. The first search reads the sources (a few seconds).',
      libAlphabet:
        'Browse every Mathlib theorem by topic, in alphabetical order, without typing. Read from the sources on this computer.',
      libAlphabetTopic: 'Opens or closes the theorems of this topic.',
      libAlphabetSearch:
        'Runs the full-text search on this word: it also finds theorems filed elsewhere, such as Nat.prime_two.',
      libPattern:
        'Finds theorems whose conclusion has a given shape, with Mathlib’s #find command run by Lean in the connected session. The answers come from Lean, not from the source text.',
      libSearchImport:
        'Adds “#check @name” at the end of the open file of the mathlib-demo project and sends it to Lean: Lean shows the statement, or an error if the name does not exist.',
      libOpenCatalog:
        'Opens in the workbench the file that holds all these theorems, with a usage example for each. Connect Lean so that it checks them. This file is yours: your changes are only written when you click “Save”.',
      welcomeEnv:
        'Tools detected on your machine by the real bridge: elan (Lean versions), lean (the compiler), lake (the project manager).',
      welcomeRefresh: 'Re-runs real binary detection and shows installed versions.',
      welcomeElan:
        "elan: Lean's version manager. It reads the project's lean-toolchain file to pick the right version.",
      welcomeLean:
        'lean: the compiler and proof checker. It, and it alone, certifies that a theorem is true.',
      welcomeLake: "lake: Lean's build tool. It compiles files and starts the language server.",
      welcomeAuthority:
        'Fundamental rule: nothing is "verified" until Lean confirms it. When disconnected, examples are explicitly marked static.',
      welcomeCapabilities:
        "Security and honesty guarantees verified by the project's tests, permanently active.",
      welcomeOpenDemo:
        'Opens the pre-approved demo project (phase0-demo) and goes to the workbench. No personal file is modified.',
      welcomeStart: 'Go straight to the workbench without opening a project.',
      navWelcome: 'Home page: Lean environment status and application guarantees.',
      navWorkbench: 'The workbench: Lean editor, proof state, proof tree, AI assistant.',
      wbProjectSearch:
        'Search and open a project from the workspace. The isolated demo project is always available.',
      wbProjectSave:
        'Writes the editor content to the project file on disk (approved user projects only; the demo project stays non-destructive). Importing a theorem or syncing with Lean saves nothing: only this button writes the file.',
      wbProjectRename:
        'Renames the project folder inside the workspace. Close the Lean session first; trust must be approved again for the new path.',
      wbProjectDelete:
        'Permanently deletes the project folder and all its files. Irreversible action, unavailable for the demo project.',
      navDocs: 'Glossary and illustrated Lean encyclopedia — for readers new to Lean.',
      connectPrimary:
        'Starts or stops a real Lean session (LSP server launched via lake). The status bar switches to "Connected to Lean 4".',
      wbProjectPanel:
        'Files of the open project. Opening is non-destructive: Lean only runs on approved folders.',
      wbTrustBadge:
        'Folder trust status (Workspace Trust): approved = Lean may run on it; unapproved = read-only.',
      wbToolchain:
        'Exact Lean version requested by the project (lean-toolchain file), managed by elan.',
      wbMathlib:
        "Mathlib: Lean's large mathematical library. Absent here: the demo project is deliberately minimal.",
      wbReadOnly:
        'The app never writes to your files: editing code happens in the built-in editor, in memory.',
      wbFiles: '.lean files of the project. Click to open one in the central editor.',
      wbFileEntry: 'Opens this file and synchronizes it with the Lean server.',
      wbDeclarations:
        'Theorems and definitions of the file, extracted from the real Lean server (getDocumentSymbols) — no local parsing.',
      wbDeclarationEntry:
        'Selects this declaration: the proof timeline is then scoped to that theorem.',
      wbCloseProject: 'Closes the project without modifying any file.',
      wbExternalLabel:
        'Inspect a personal Lean folder read-only, if it lives under LEAN_WORKSPACE_ROOT.',
      wbExternalInput:
        'Absolute path of the folder to inspect, inside the allowed LEAN_WORKSPACE_ROOT.',
      wbExternalSubmit: 'Opens the folder read-only after path-confinement checks.',
      edEditor:
        'Editor of the current document. In Edit mode the code is editable; in View mode it is rendered mathematically.',
      edEdit:
        'Edit mode: the code is editable. Diagnostics remain those of the real Lean after sync.',
      edView:
        'Reading mode: mathematical rendering of the code; click a line to move the cursor there.',
      edReset: 'Restores the original content of the demo project file, in memory.',
      edSync:
        'Sends the editor content to the real Lean server: diagnostics, symbols and proof states are recomputed by the compiler. A Mathlib import can take several minutes on first run.',
      edVerifBadge:
        'Document verification status: green = verified by Lean 4, red = errors. Click to open the details at the bottom of the screen.',
      edCursor: 'Cursor position (line:column). The proof state is queried at this position.',
      edVersion:
        'Document version on the LSP side, and “Saved” or “Not saved” depending on whether the editor text is the file on disk.',
      edStaticNotice:
        'No active Lean session: the display is an explicit static example, nothing is presented as verified.',
      psPanel:
        'Everything Lean returns at the cursor position: goals, hypotheses, target, proof tree.',
      psEngine: 'State of the Lean 4 engine connection and detected versions.',
      psConnect: 'Starts the Lean LSP server (lake env lean --server) for this project.',
      psDisconnect: 'Cleanly stops the LSP session.',
      psRefreshEnv: 'Re-checks the installed elan/lean/lake binaries.',
      psTabState: 'Current state: the goals and hypotheses Lean returned at the cursor position.',
      psTabFlow: 'Proof graph: the tactic timeline and the subgoal tree (clickable branches).',
      psQueryState:
        'Queries Lean at the cursor position: goals, hypotheses, target — real engine data.',
      psExtractTimeline: 'Extracts the full proof timeline of the selected theorem.',
      aiPanel:
        'Pedagogical assistant powered by a free OpenRouter model. Explains, never verifies.',
      aiExplain:
        'Asks the AI to explain the current goal and tactic. The text remains a proposal, never a formal confirmation.',
      btDiagnostics:
        'Errors and warnings returned by the Lean compiler on the file, at every synchronization.',
      btVerification: 'Verification summary: status, authority (Lean 4 or none), error counters.',
      btLogs: 'Technical bridge log: connections, LSP requests, transport errors.',
      btVerifStatus:
        'Global verification status: "verified by Lean" only if the compiler validated the document.',
      stLanguage: 'Interface language (French or English).',
      stTheme: 'Light or dark interface theme.',
      stGuidedWorkflow:
        'Shows or hides the “Guided workflow” panel at the bottom right. It is hidden by default; your choice is remembered.',
      stEndpoint:
        'Local bridge address (127.0.0.1 only). The bridge relays the UI to the Lean server.',
      stSecurity:
        'The bridge listens on the loopback interface only, with an ephemeral session token: no network exposure.',
      stSystem:
        "Diagnoses the installed Lean tools (elan, lean, lake) and the application's technical guarantees. If a tool is missing, follow the section's instructions.",
      stTechnical:
        'Technical summary of the Lean 4 LSP protocol feasibility study (read-only, purely informative).',
      stAiSection: 'Pedagogical assistant configuration: OpenRouter API key and free model.',
      stAiKey:
        'Your personal OpenRouter key (sk-or-…). It stays in bridge memory, never written to disk nor returned by the API.',
      stAiModel:
        'Model used for explanations. Only free models (:free suffix) are offered — no paid call is possible.',
      stAiSave:
        'Applies the AI configuration in bridge memory. The status switches to "configured".',
      tbTheme: 'Switch between light and dark themes.',
      tbTour: 'Replays the guided tour: commented walkthrough with automatic demo of the actions.',
      tbScreenHelp:
        'Presents the elements of the current screen in a few steps, highlighting them.',
      stScreenTourPrompts:
        'On the first visit of each screen, a small card offers to show it. Turn it off if you already know the application; the “Help for this screen” button stays available.',
      tbSettings: 'Opens settings: language, theme, bridge, AI assistant.',
      tbLocale: 'FR/EN language switch.',
      navExplorer: 'Interactive map of a theorem: goals, tactics and verdict observed by Lean.',
      navLibrary: 'Mathlib library: catalog of real theorems to import and verify with Lean.',
      navLearn:
        'Lean Fundamentals: a progressive tutorial, with examples checked by Lean and corrected exercises.',
      navGuides:
        'Implementation guides for cases that need setup before Lean can check, such as a proof from a large external project.',
      fileConfigLakefile:
        'Build configuration file (TOML): declares compilation targets and dependencies such as Mathlib. This is not Lean code: Lean does not execute it.',
      fileConfigToolchain:
        'Pins the exact Lean version used by the project; elan installs it automatically. This is not Lean code: Lean does not execute it.',
      fileConfigManifest:
        'Frozen list of dependencies downloaded by lake (generated automatically). This is not Lean code: Lean does not execute it.',
      fileConfigGeneric:
        'Project settings file: not executed by Lean. Select a .lean file to write and verify code.',
      fileConfigNoticeTitle: 'Settings file — not executable by Lean',
      fileConfigNoticeBody:
        'This file describes the project (build, Lean version, dependencies): the Lean engine does not compile it and no proof state is derived from it. Select a .lean file in the list to write and verify code.',
    },
  },
};

export function getDictionary(locale: SupportedLocale): TranslationDictionary {
  return translations[locale];
}

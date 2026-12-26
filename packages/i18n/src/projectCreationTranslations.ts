/** Texts of the « Créer un projet » card on the home page. */
export interface ProjectCreationDictionary {
  title: string;
  intro: string;
  open: string;
  nameLabel: string;
  namePlaceholder: string;
  nameHint: string;
  nameInvalid: string;
  withMathlib: string;
  withMathlibHelp: string;
  withoutMathlib: string;
  withoutMathlibHelp: string;
  next: string;
  cancel: string;
  confirmTitle: string;
  confirmCommand: string;
  confirmFolder: string;
  confirmDownload: string;
  confirmNoDownload: string;
  freeSpace: string;
  freeSpaceUnknown: string;
  lowSpace: string;
  start: string;
  back: string;
  running: string;
  steps: { 'lake-new': string; 'cache-get': string; build: string };
  lakeNewMathlib: string;
  stepStates: { done: string; running: string; waiting: string };
  lastOutput: string;
  stop: string;
  done: string;
  openInWorkbench: string;
  approveNote: string;
  failed: string;
  cancelled: string;
  leftoverNote: string;
  another: string;
  noWorkspace: string;
  noLake: string;
}

export const projectCreationFr: ProjectCreationDictionary = {
  title: 'Créer un projet',
  intro:
    'Un nouveau projet Lean dans votre espace de travail, créé par Lake (« lake new »). Il apparaît ensuite dans la liste des projets de l’Espace de travail.',
  open: 'Créer un projet',
  nameLabel: 'Nom du projet',
  namePlaceholder: 'MesPreuves',
  nameHint: 'Lettres, chiffres et « _ », en commençant par une lettre (40 caractères au plus).',
  nameInvalid: 'Nom invalide : par exemple MesPreuves ou theorie_des_nombres.',
  withMathlib: 'Avec Mathlib',
  withMathlibHelp:
    'Pour rapatrier les théorèmes de la Bibliothèque. Lake télécharge Mathlib et sa version compilée : environ {size}, de quelques minutes à plus d’une heure selon la connexion.',
  withoutMathlib: 'Sans Mathlib',
  withoutMathlibHelp:
    'Un projet Lean seul : rien n’est téléchargé, il est prêt en quelques secondes.',
  next: 'Continuer',
  cancel: 'Annuler',
  confirmTitle: 'Vérifiez avant de lancer',
  confirmCommand: 'Commande lancée',
  confirmFolder: 'Dossier créé',
  confirmDownload:
    'Téléchargement : environ {size} (Mathlib et sa version compilée, mesuré sur mathlib-demo).',
  confirmNoDownload: 'Aucun téléchargement.',
  freeSpace: 'Espace libre sur le disque : {size}.',
  freeSpaceUnknown: 'Espace libre sur le disque : inconnu.',
  lowSpace: 'Attention : l’espace libre est faible pour un projet avec Mathlib.',
  start: 'Lancer la création',
  back: 'Retour',
  running: 'Création de « {name} » en cours',
  steps: {
    'lake-new': 'Création du projet (lake new)',
    'cache-get': 'Version compilée de Mathlib (lake exe cache get)',
    build: 'Compilation du projet (lake build)',
  },
  stepStates: { done: 'fait', running: 'en cours', waiting: 'à venir' },
  lakeNewMathlib: 'Lake y télécharge Mathlib : c’est l’étape la plus longue.',
  lastOutput: 'Dernière ligne de Lake',
  stop: 'Arrêter',
  done: 'Projet « {name} » créé dans {path}.',
  openInWorkbench: 'Ouvrir dans l’Espace de travail',
  approveNote:
    'L’Espace de travail vous demandera d’approuver le projet avant que Lean ne s’y lance.',
  failed: 'La création a échoué : {error}',
  cancelled: 'Création arrêtée.',
  leftoverNote:
    'Ce qui a déjà été créé reste dans {path} : vous pouvez l’ouvrir dans l’Espace de travail puis le supprimer, ou relancer avec un autre nom.',
  another: 'Créer un autre projet',
  noWorkspace: 'Indisponible : aucun espace de travail n’est configuré (LEAN_WORKSPACE_ROOT).',
  noLake: 'Indisponible : Lake n’est pas installé (voir Paramètres › État du système).',
};

export const projectCreationEn: ProjectCreationDictionary = {
  title: 'Create a project',
  intro:
    'A new Lean project in your workspace, created by Lake (“lake new”). It then appears in the project list of the Workbench.',
  open: 'Create a project',
  nameLabel: 'Project name',
  namePlaceholder: 'MyProofs',
  nameHint: 'Letters, digits and “_”, starting with a letter (40 characters at most).',
  nameInvalid: 'Invalid name: for instance MyProofs or number_theory.',
  withMathlib: 'With Mathlib',
  withMathlibHelp:
    'To bring in the theorems of the Library. Lake downloads Mathlib and its compiled version: about {size}, from a few minutes to more than an hour depending on the connection.',
  withoutMathlib: 'Without Mathlib',
  withoutMathlibHelp: 'A plain Lean project: nothing is downloaded, it is ready in a few seconds.',
  next: 'Continue',
  cancel: 'Cancel',
  confirmTitle: 'Check before starting',
  confirmCommand: 'Command run',
  confirmFolder: 'Folder created',
  confirmDownload:
    'Download: about {size} (Mathlib and its compiled version, measured on mathlib-demo).',
  confirmNoDownload: 'Nothing is downloaded.',
  freeSpace: 'Free disk space: {size}.',
  freeSpaceUnknown: 'Free disk space: unknown.',
  lowSpace: 'Warning: free space is low for a project with Mathlib.',
  start: 'Start',
  back: 'Back',
  running: 'Creating “{name}”',
  steps: {
    'lake-new': 'Creating the project (lake new)',
    'cache-get': 'Compiled Mathlib (lake exe cache get)',
    build: 'Building the project (lake build)',
  },
  stepStates: { done: 'done', running: 'running', waiting: 'to come' },
  lakeNewMathlib: 'Lake downloads Mathlib here: this is the longest step.',
  lastOutput: 'Last line from Lake',
  stop: 'Stop',
  done: 'Project “{name}” created in {path}.',
  openInWorkbench: 'Open in the Workbench',
  approveNote: 'The Workbench will ask you to approve the project before Lean runs in it.',
  failed: 'Creation failed: {error}',
  cancelled: 'Creation stopped.',
  leftoverNote:
    'What was already created stays in {path}: you can open it in the Workbench and delete it, or start again with another name.',
  another: 'Create another project',
  noWorkspace: 'Unavailable: no workspace is configured (LEAN_WORKSPACE_ROOT).',
  noLake: 'Unavailable: Lake is not installed (see Settings › System status).',
};

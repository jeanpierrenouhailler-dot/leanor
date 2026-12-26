/** Texts of the « Créer un projet » card on the home page. */
export interface ProjectCreationDictionary {
  title: string;
  intro: string;
  open: string;
  nameLabel: string;
  namePlaceholder: string;
  nameHint: string;
  nameInvalid: string;
  shareMathlib: string;
  shareMathlibHelp: string;
  shareUnavailable: string;
  confirmShare: string;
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
  steps: {
    'lake-new': string;
    'cache-get': string;
    'share-setup': string;
    'share-check': string;
    build: string;
  };
  shareStale: string;
  shareRebuilt: string;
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
  checking: string;
}

export const projectCreationFr: ProjectCreationDictionary = {
  title: 'Créer un projet',
  intro:
    'Un nouveau projet Lean dans votre espace de travail, avec ou sans Mathlib, compilé par Lake. Il apparaît ensuite dans la liste des projets de l’Espace de travail.',
  open: 'Créer un projet',
  nameLabel: 'Nom du projet',
  namePlaceholder: 'MesPreuves',
  nameHint: 'Lettres, chiffres et « _ », en commençant par une lettre (40 caractères au plus).',
  nameInvalid: 'Nom invalide : par exemple MesPreuves ou theorie_des_nombres.',
  shareMathlib: 'Partager le Mathlib de mathlib-demo',
  shareMathlibHelp:
    'Rien n’est téléchargé et le projet ne prend que quelques Mo : il utilise le Mathlib déjà installé dans mathlib-demo (Lean {toolchain}, Mathlib {rev}). Il suit cette installation : si vous préparez à nouveau Mathlib dans la Bibliothèque, ce projet change de version lui aussi, et il ne fonctionne plus si mathlib-demo est supprimé.',
  shareUnavailable:
    'Préparez d’abord Mathlib dans la Bibliothèque : il pourra ensuite être partagé.',
  confirmShare:
    'Aucun téléchargement. Le projet déclare les paquets de {source} comme dépendances locales et ne prend que quelques Mo ; Lake vérifie d’abord que ce Mathlib est à jour sans rien compiler, puis ne compile que les fichiers du projet ; la création s’arrête s’il tentait de recompiler Mathlib.',
  withMathlib: 'Avec sa propre copie de Mathlib',
  withMathlibHelp:
    'Pour rapatrier les théorèmes de la Bibliothèque. Lake télécharge sa propre copie de Mathlib : environ {download} d’archives (moins si elles sont déjà dans le cache de Mathlib), environ {size} sur le disque une fois décompressée.',
  withoutMathlib: 'Sans Mathlib',
  withoutMathlibHelp:
    'Un projet Lean seul : rien n’est téléchargé, il est prêt en quelques secondes.',
  next: 'Continuer',
  cancel: 'Annuler',
  confirmTitle: 'Vérifiez avant de lancer',
  confirmCommand: 'Commande lancée',
  confirmFolder: 'Dossier créé',
  confirmDownload:
    'Téléchargement : environ {download} d’archives compressées, sauf celles déjà dans ~/.cache/mathlib pour la même version de Mathlib. Espace disque : environ {size} une fois décompressé (mesuré sur mathlib-demo).',
  confirmNoDownload: 'Aucun téléchargement.',
  freeSpace: 'Espace libre sur le disque : {size}.',
  freeSpaceUnknown: 'Espace libre sur le disque : inconnu.',
  lowSpace: 'Attention : l’espace libre est faible pour un projet avec Mathlib.',
  start: 'Lancer la création',
  back: 'Retour',
  running: 'Création de « {name} » en cours',
  steps: {
    'lake-new': 'Création du projet (lake new)',
    'share-setup': 'Écriture du projet (Mathlib partagé avec mathlib-demo)',
    'share-check': 'Vérification du Mathlib partagé (lake build --no-build Mathlib)',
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
  shareStale:
    'Le Mathlib de mathlib-demo n’est pas à jour : certains de ses fichiers compilés ne correspondent plus à leurs sources. Rien n’a été compilé. Préparez à nouveau Mathlib dans la Bibliothèque, puis relancez la création, ou choisissez sa propre copie de Mathlib.',
  shareRebuilt:
    'Lake a commencé à recompiler le Mathlib partagé : la création a été arrêtée aussitôt. Préparez à nouveau Mathlib dans la Bibliothèque avant de réessayer.',
  cancelled: 'Création arrêtée.',
  leftoverNote:
    'Ce qui a déjà été créé reste dans {path} : vous pouvez l’ouvrir dans l’Espace de travail puis le supprimer, ou relancer avec un autre nom.',
  another: 'Créer un autre projet',
  noWorkspace: 'Indisponible : aucun espace de travail n’est configuré (LEAN_WORKSPACE_ROOT).',
  noLake: 'Indisponible : Lake n’est pas installé (voir Paramètres › État du système).',
  checking: 'Vérification de l’environnement Lean…',
};

export const projectCreationEn: ProjectCreationDictionary = {
  title: 'Create a project',
  intro:
    'A new Lean project in your workspace, with or without Mathlib, built by Lake. It then appears in the project list of the Workbench.',
  open: 'Create a project',
  nameLabel: 'Project name',
  namePlaceholder: 'MyProofs',
  nameHint: 'Letters, digits and “_”, starting with a letter (40 characters at most).',
  nameInvalid: 'Invalid name: for instance MyProofs or number_theory.',
  shareMathlib: 'Share the Mathlib of mathlib-demo',
  shareMathlibHelp:
    'Nothing is downloaded and the project takes only a few MB: it uses the Mathlib already installed in mathlib-demo (Lean {toolchain}, Mathlib {rev}). It follows that installation: if you prepare Mathlib again in the Library, this project changes version too, and it stops working if mathlib-demo is deleted.',
  shareUnavailable: 'Prepare Mathlib in the Library first: it can then be shared.',
  confirmShare:
    'Nothing is downloaded. The project declares the packages of {source} as local dependencies and takes only a few MB; Lake first checks that this Mathlib is up to date without compiling anything, then builds only the project’s files; creation stops if it tried to rebuild Mathlib.',
  withMathlib: 'With its own copy of Mathlib',
  withMathlibHelp:
    'To bring in the theorems of the Library. Lake downloads its own copy of Mathlib: about {download} of archives (less if they are already in the Mathlib cache), about {size} on disk once unpacked.',
  withoutMathlib: 'Without Mathlib',
  withoutMathlibHelp: 'A plain Lean project: nothing is downloaded, it is ready in a few seconds.',
  next: 'Continue',
  cancel: 'Cancel',
  confirmTitle: 'Check before starting',
  confirmCommand: 'Command run',
  confirmFolder: 'Folder created',
  confirmDownload:
    'Download: about {download} of compressed archives, except those already in ~/.cache/mathlib for the same Mathlib version. Disk space: about {size} once unpacked (measured on mathlib-demo).',
  confirmNoDownload: 'Nothing is downloaded.',
  freeSpace: 'Free disk space: {size}.',
  freeSpaceUnknown: 'Free disk space: unknown.',
  lowSpace: 'Warning: free space is low for a project with Mathlib.',
  start: 'Start',
  back: 'Back',
  running: 'Creating “{name}”',
  steps: {
    'lake-new': 'Creating the project (lake new)',
    'share-setup': 'Writing the project (Mathlib shared with mathlib-demo)',
    'share-check': 'Checking the shared Mathlib (lake build --no-build Mathlib)',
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
  shareStale:
    'The Mathlib of mathlib-demo is not up to date: some of its compiled files no longer match their sources. Nothing was compiled. Prepare Mathlib again in the Library, then start again, or choose its own copy of Mathlib.',
  shareRebuilt:
    'Lake started rebuilding the shared Mathlib: creation was stopped at once. Prepare Mathlib again in the Library before trying again.',
  cancelled: 'Creation stopped.',
  leftoverNote:
    'What was already created stays in {path}: you can open it in the Workbench and delete it, or start again with another name.',
  another: 'Create another project',
  noWorkspace: 'Unavailable: no workspace is configured (LEAN_WORKSPACE_ROOT).',
  noLake: 'Unavailable: Lake is not installed (see Settings › System status).',
  checking: 'Checking the Lean environment…',
};

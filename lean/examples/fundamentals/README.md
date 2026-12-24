# Les Fondamentaux de Lean — exemples

Les exemples du tutoriel « Les Fondamentaux de Lean » de Lean Visual Lab, sous forme de projet Lean 4.

**Fichiers générés** : ne pas les modifier à la main. La source est `packages/i18n/src/learnExamples.ts` ; `npm run tutorial:export` réécrit ce dossier.

- `Fondamentaux/` : les exemples et les corrigés, qui compilent sans erreur ni `sorry` (bibliothèque du projet) ;
- `Enonces/` : les énoncés des exercices, avec `sorry` à remplacer ;
- `Erreurs/` : les erreurs fréquentes, que Lean doit refuser (hors bibliothèque).

Vérifiés le 2026-12-24 avec Lean 4.37.0-rc2 et Mathlib `dee8aebd1fb112149d288e7514efd6949189b4e1`, par `npm run tutorial:check`, qui compile chaque fichier et compare les réponses de Lean à celles affichées dans la page.

Pour construire le projet (télécharge Mathlib et son cache, plusieurs Go) :

```bash
lake exe cache get
lake build
```

Licence : MIT, comme le reste du dépôt.

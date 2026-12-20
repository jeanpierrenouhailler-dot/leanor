# Validation Flow Map — Rapport de la phase 3 (étapes de la validation)

Date : 20 décembre 2026. Phase validée par le mainteneur le 20 décembre 2026. Rien n'est commité, poussé ni publié. Fonctionnement : [spécification, section 7](../specifications/VALIDATION_FLOW_MAP.md). Essai préalable : [rapport d'essai](VALIDATION_FLOW_MAP_PHASE_3_SPIKE.md).

## 1. État

| Élément | Statut |
| --- | --- |
| Bande de sept étapes, avec explication, messages de Lean et provenance | IMPLÉMENTÉ |
| Cinq états : confirmée, en cours, échouée, non observable, non applicable | IMPLÉMENTÉ |
| Erreur de syntaxe distinguée des autres, après l'analyse | IMPLÉMENTÉ |
| Seconde vérification par le noyau ; un refus donne « Erreur » | IMPLÉMENTÉ, aussi sur la carte d'un fichier |
| En-tête illisible ou import introuvable expliqué dans la page | IMPLÉMENTÉ |
| Noms inconnus identifiés | PARTIEL : Lean 4.14.0 ne les marque pas, l'étape est « non observable » |
| Noyau après `native_decide` avec Lean 4.14.0 | NON OBSERVABLE : la seconde vérification ne conclut pas |
| Textes FR et EN | IMPLÉMENTÉ |

**Défaut corrigé** : un théorème `1 = 2`, prouvé à partir d'un faux théorème ajouté avec `debug.skipKernelTC`, restait « Validé » après l'analyse. Il est maintenant en « Erreur », avec le message du noyau.

Aucune dépendance ajoutée.

## 2. Fichiers

- **Créés** : `packages/proof-model/src/validationStages.ts`, `packages/visualizations/src/ValidationFlowMap/StageBand.tsx`, `tests/unit/validationStages.test.ts`, ce rapport.
- **Étendus** : `dependencyProbe.ts`, `dependencyAnalysis.ts`, `bridgeService.ts`, `types.ts` (bridge) ; `validationFlow.ts`, `buildValidationFlow.ts`, `attachDependencies.ts`, `projectGraph.ts` (modèle) ; `App.tsx`, `bridgeClient.ts`, `useValidationFlow.ts`, `ExplorerView.tsx`, `DependencyBar.tsx` (web) ; `FlowInspector`, `presentation` (carte) ; traductions, tests et documentation.
- **Changement de comportement** : analyser un `example` ne donne plus une erreur (`DEPENDENCIES_NO_CONSTANT` est supprimé). Ses étapes sont affichées, et la page dit que ses dépendances restent inconnues.

## 3. Tests exécutés (Linux)

| Vérification | Résultat |
| --- | --- |
| `npm run lint`, `npm run format:check`, `npm run build`, `npm run build:bridge` | réussis |
| `npm test` (Lean 4.14.0) | 29 fichiers, 284 tests réussis |
| Tests de la carte avec Lean 4.37.1 | 32 sur 32 |
| `explorer.e2e.mjs` (Chromium, vrai Lean) | tous les contrôles réussis, dont les étapes |
| `explorerResilience.e2e.mjs` | 9 contrôles réussis |
| Fausse preuve et `native_decide` dans le navigateur | conformes ; anglais, mode sombre et mobile relus sur captures |
| Projet Mathlib réel (4.37.0-rc2), texte en mémoire | étapes correctes sur une preuve juste et deux fausses ; 13 à 18 s par analyse sur une machine très chargée |

La sonde seule a aussi été essayée avec Lean 4.36.0 et 4.37.0-rc2.

**Échec intermittent trouvé et corrigé** : `bridgeSecurity.test.ts` échouait parfois (401). Son jeton de test durait 5 s, moins que le test lui-même sur une machine chargée. Il dure maintenant 60 s ; l'application n'est pas concernée (30 min). C'est peut-être l'échec non expliqué de la phase 2.

**Échec non expliqué** : un passage de ce même fichier a ensuite échoué sur le test de l'assistant IA. Les 6 passages suivants et la suite complète ont réussi. Ce test interroge le vrai service OpenRouter ; un réseau lent est une cause possible, non vérifiée.

## 4. Limites et risques

- **Avant l'analyse**, une preuve qui contourne le noyau est encore affichée « Validé ».
- Les fichiers **importés** ne sont pas revérifiés : un contournement y reste invisible.
- L'ordre des étapes est une simplification ; la page le dit.
- Une preuve longue à vérifier l'est une seconde fois. Sur la carte d'un fichier, la vérification s'arrête après 20 s et le reste est signalé.
- La sonde dépend de l'API interne de Lean : les tests avec le vrai Lean restent nécessaires à chaque nouvelle version.

## 5. Non vérifié

- Windows, macOS et la fenêtre desktop. Le bundle du bridge a été construit, pas relancé seul pour cette phase.
- Projet dont le `lakefile` définit des options, projet réel de plusieurs dizaines de fichiers.

# Validation Flow Map — Rapport de la phase 2 (dépendances et axiomes)

Date : 19 décembre 2026. Dépendances d'un théorème validées par le mainteneur le 20 décembre 2026 ; carte du projet ajoutée et validée le même jour (section 6). La phase 2 est terminée. Rien n'est commité, poussé ni publié. Fonctionnement : [spécification, section 7](../specifications/VALIDATION_FLOW_MAP.md). Essai préalable : [rapport d'essai](VALIDATION_FLOW_MAP_PHASE_2_SPIKE.md).

## 1. État

| Élément | Statut |
| --- | --- |
| Dépendances directes, énoncé et preuve distingués | IMPLÉMENTÉ |
| Regroupement par fichier, bibliothèque et module, replié au départ | IMPLÉMENTÉ |
| Axiomes transitifs ; `sorry` importé détecté et localisé | IMPLÉMENTÉ |
| Verdict révisé (« Validé » vers « Avertissement », doute de voisinage levé) | IMPLÉMENTÉ |
| Lancement à la demande, annulation, délai, invalidation après modification | IMPLÉMENTÉ |
| Repli sur le serveur Lean avec motif affiché | IMPLÉMENTÉ |
| Textes FR et EN | IMPLÉMENTÉ |
| Projets dont le `lakefile` définit des options | PARTIEL : options ignorées, résultat écarté si les erreurs diffèrent |
| Carte du projet : fichiers, imports, dépendances entre théorèmes, navigation à trois niveaux | IMPLÉMENTÉ, voir la section 6 |

Aucune dépendance ajoutée. Le programme Lean est intégré au bundle du bridge : aucun fichier supplémentaire à embarquer dans l'application desktop.

## 2. Fichiers

- **Créés** : `services/lean-bridge/src/{dependencyProbe,dependencyAnalysis}.ts`, `packages/proof-model/src/attachDependencies.ts`, `apps/web/src/useFlowDependencies.ts`, `apps/web/src/components/DependencyBar.tsx`, `tests/unit/flowDependencies.test.ts`, ce rapport.
- **Modifiés** : `bridgeService.ts`, `httpServer.ts`, `types.ts` (bridge) ; `validationFlow.ts`, `index.ts` (modèle) ; `App.tsx`, `bridgeClient.ts`, `ExplorerView.tsx` (web) ; `FlowInspector`, `FlowEdgePath`, `presentation`, `ValidationFlowMap` (carte) ; traductions, tests et documentation.

## 3. Tests exécutés (Linux)

| Vérification | Résultat |
| --- | --- |
| `npm run lint`, `npm run format:check`, `npm run build`, `npm run build:bridge` | réussis |
| `npm test` | 27 fichiers, 229 tests réussis (23 nouveaux) |
| Tests de la carte avec Lean 4.14.0 et avec 4.37.1 | 19 sur 19 pour chaque version |
| `explorer.e2e.mjs` (Chromium, vrai Lean) | 15 contrôles réussis, dont les dépendances |
| `explorerResilience.e2e.mjs` | 9 contrôles réussis |
| Bundle du bridge lancé seul, comme en mode installé | analyse réussie |
| Projet Mathlib réel (4.37.0-rc2), texte en mémoire | 134 dépendances en 4 s ; `sorry` caché attribué à la bonne déclaration ; dossier du projet inchangé |

**Un échec non expliqué** : un passage de `npm test` a échoué sur un test dont le nom n'a pas été relevé. Les 14 passages suivants, dont 6 sous forte charge, ont réussi. Le test de deux analyses simultanées dépendait de l'ordonnancement ; il a été rendu déterministe, sans preuve qu'il était en cause. Une autre cause plausible a été trouvée en phase 3 : voir la section 3 de [son rapport](VALIDATION_FLOW_MAP_PHASE_3.md).

## 4. Non vérifié

- Windows et macOS, en particulier l'annulation (`taskkill`).
- Fenêtre desktop elle-même : seul son bridge a été essayé avec la phase 2.
- Fichier long ou lent, délai de 180 s dans l'interface, mémoire insuffisante.
- Projet dont le `lakefile` définit des options.
- Listes de constantes : pas de contrôle indépendant. Les axiomes, eux, ont été comparés à `#print axioms` pendant l'essai.

## 5. Risques

- La sonde dépend de l'API interne de Lean. Une version incompatible donne un refus affiché, pas un résultat faux ; les tests avec le vrai Lean restent nécessaires à chaque nouvelle version, or la CI GitHub ne s'exécute pas.
- Une analyse charge de nouveau les bibliothèques : jusqu'à 4,4 Go de mémoire de pointe avec Mathlib, en plus de la session.
- Une preuve affichée « Validé » **avant** l'analyse peut encore reposer sur un `sorry` importé. Le bandeau le signale et propose l'analyse.

## 6. Carte du projet (20 décembre 2026)

| Élément | Statut |
| --- | --- |
| Fichiers du projet, imports résolus par Lean, bibliothèques, modules introuvables | IMPLÉMENTÉ |
| Dépendances entre les déclarations d'un fichier et vers les autres fichiers du projet | IMPLÉMENTÉ |
| Navigation Projet › Fichier › Élément | IMPLÉMENTÉ |
| Vue unique de tous les théorèmes du projet | NON IMPLÉMENTÉ : il faudrait élaborer chaque fichier |
| Déclarations d'un bloc `mutual` | PARTIEL : affichées, sans carte détaillée ni appels réciproques |

Créés : `packages/proof-model/src/projectGraph.ts`, `apps/web/src/useProjectGraph.ts`, `apps/web/src/components/GraphBar.tsx`, `tests/unit/projectGraph.test.ts`. La sonde, son lancement, le bridge, la carte et la page existants sont étendus. Aucune dépendance ajoutée.

### Tests exécutés (Linux)

| Vérification | Résultat |
| --- | --- |
| `npm run lint`, `npm run build`, `npm run build:bridge` | réussis |
| `npm test` | 28 fichiers, 252 tests réussis (23 nouveaux), quatre passages de suite |
| Tests de la carte avec Lean 4.37.1 | 24 sur 24 |
| `explorer.e2e.mjs`, `explorerResilience.e2e.mjs` | réussis, sur la version de production et le port 3100 (le port 3000 était occupé) |
| Bundle du bridge lancé seul | cartes du projet et d'un fichier obtenues |
| Projet Mathlib réel (4.37.0-rc2), sonde lancée directement | imports en 8 s au premier lancement, fichier en 2,6 s une fois les bibliothèques en cache (20 s au premier essai) ; `sorry` attribué ; dossier du projet inchangé |
| 450 déclarations enchaînées, sans Mathlib, sonde seule | 2,5 s |

Relevé pendant les tests : le plan du document fourni par Lean omet les blocs `mutual`. La première version de la carte perdait donc ces déclarations sans le dire ; elles sont maintenant prises dans l'environnement de Lean, et la limite est affichée.

### Non vérifié

- Windows et macOS, où la comparaison des chemins de fichiers diffère ; fenêtre desktop.
- Projet réel de plusieurs dizaines de fichiers : le projet Mathlib disponible n'en contient qu'un. Le placement de 500 fichiers n'est testé que par le calcul, pas à l'écran.
- Projet dont les sources sont dans un sous-dossier (`srcDir`).

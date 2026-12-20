# Phase 2 — Essai de faisabilité de l'extension Lean

Date : 19 décembre 2026. Essai mené hors du dépôt ; le résultat intégré est décrit dans le [rapport de la phase 2](VALIDATION_FLOW_MAP_PHASE_2.md). Décision du mainteneur : obtenir les dépendances par une extension Lean, le serveur Lean seul servant de repli.

## Conclusion

Faisable, et moins coûteux que prévu : un **script Lean d'une quarantaine de lignes** suffit. `lake env lean --run Probe.lean <fichier>` élabore le texte, puis lit l'environnement de Lean. Il n'y a **aucun paquet à compiler par version** et rien à ajouter au projet de l'utilisateur. Le même script fonctionne sur 4.14.0, 4.37.0-rc2 et 4.37.1.

## Ce que la sonde rapporte

Pour chaque déclaration du fichier : constantes de l'énoncé, constantes de la preuve (terme accepté par Lean), nature et module d'origine de chacune, axiomes transitifs.

| Cas essayé | Résultat |
| --- | --- |
| `sorry` dans un fichier importé | détecté (`sorryAx`), alors que le fichier n'a aucune erreur |
| `sorry` importé, système `module` (4.37.1) | détecté |
| Axiome personnel importé | détecté |
| `omega`, `simp`, `nlinarith` | dépendances ajoutées par la tactique visibles |
| `native_decide` | détecté ; le nom de l'axiome change selon la version |
| Bloc `mutual` | déclarations visibles (absentes du plan du document) |
| Théorème en erreur (`by rfl` faux) | présent, avec `sorryAx` |
| Import non compilé | erreurs, aucune déclaration |

Les axiomes ont été comparés à `#print axioms` pour 9 théorèmes sur 4.14.0 et 4.37.1, un sur Mathlib et un par variante `module` : mêmes axiomes. Les listes de constantes n'ont pas eu de contrôle indépendant.

## Coût mesuré

| Fichier | Durée | Mémoire de pointe |
| --- | --- | --- |
| Projet de démonstration, 4.14.0 | 0,5 s | 0,75 Go |
| Projet de démonstration, 4.37.1 | 0,8 s | 1,8 Go |
| Petit fichier important `Mathlib.Tactic` | 22,7 s au premier lancement, puis 2 à 3 s | 4,4 Go |

La mémoire comprend les bibliothèques Lean projetées depuis le disque, en principe partageables avec le serveur ; la part propre n'a pas été mesurée.

## Contraintes pour la phase 2

1. **Le fichier est élaboré une seconde fois.** Un fichier lent coûte donc double : lancement à la demande, un seul à la fois, délai maximal et annulation.
2. **Autorité** : le résultat vaut pour le texte exact envoyé. Il doit porter la version du document et être invalidé comme la carte.
3. **Confiance** : le script exécute les macros et initialiseurs du projet, comme la session Lean. Il doit exiger la même approbation, sans jamais s'exécuter dans un projet non approuvé.
4. **Déclarations auxiliaires** : Lean range une partie des preuves dans `auto._proof_1`, `m1._f` ou `m1.match_1`. Il faut les traverser, sinon les dépendances d'`omega` disparaissent sur 4.37.1.
5. **Deux relations distinctes** : « utilisé dans l'énoncé » et « utilisé dans la preuve » ne doivent pas être fusionnées.
6. **Volume** : 134 constantes pour un seul `nlinarith`. Il faudra regrouper par module et masquer par défaut l'infrastructure de Lean, en le disant.
7. **API internes** : deux fonctions différaient entre 4.14.0 et 4.37.1. Le script doit être testé sur chaque version prise en charge ; en cas d'échec, repli sur le serveur seul, annoncé à l'écran.

## Non vérifié

Windows et macOS, versions de Lean autres que les trois citées, fichier long, annulation en cours de calcul, projet dont le `lakefile.lean` définit des options particulières.

## Plan proposé

1. Script versionné dans le dépôt, testé sur 4.14.0 et 4.37.1, embarqué dans l'application desktop.
2. Route `POST /api/bridge/dependencies` : projet approuvé, version exacte, délai, annulation.
3. Modèle : `LibraryNode`, `ModuleNode`, `DependencyEdge`, déjà déclarés, avec leur provenance.
4. Carte : dépendances à la demande depuis un théorème, regroupées par module ; axiomes dans l'inspecteur.
5. Verdict : un théorème qui dépend de `sorryAx` par un import passe de « Validé » à « Avertissement ».

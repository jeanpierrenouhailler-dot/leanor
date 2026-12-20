# Validation Flow Map — Essai préalable à la phase 3 (étapes de la validation)

Date : 20 décembre 2026. Essai hors du projet, sous Linux : **rien n'est intégré à l'application**. Question : quelles étapes de la validation Lean laisse-t-il réellement observer ?

Suite donnée : le plan a été accepté et réalisé, voir le [rapport de la phase 3](VALIDATION_FLOW_MAP_PHASE_3.md).

Méthode : un programme Lean d'environ 130 lignes, lancé comme l'analyse des dépendances. Il traite le texte commande par commande avec les fonctions de Lean. Il a été essayé sur 22 déclarations, réussies ou volontairement fausses, avec Lean 4.14.0 et 4.37.1, puis sur le projet Mathlib (4.37.0-rc2).

## 1. Ce qui est observable

| Étape               | Observable                            | Comment                                                                                                                                       |
| ------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Lecture et imports  | oui                                   | messages de l'en-tête et du chargement des modules                                                                                            |
| Analyse syntaxique  | oui                                   | Lean analyse chaque commande avant de l'élaborer ; ses messages sont séparés                                                                  |
| Résolution des noms | en partie                             | confirmée si la déclaration n'a pas d'erreur. Un échec n'est identifié par Lean que dans les versions récentes : oui en 4.37.1, non en 4.14.0 |
| Élaboration         | oui                                   | messages restants ; énoncé et preuve distingués par la présence de `sorryAx` dans le type ou dans la valeur                                   |
| Terme de preuve     | oui                                   | valeur de la constante, avec ou sans trou                                                                                                     |
| Noyau               | **oui**, par une seconde vérification | `Lean.Replay`, fourni avec Lean, fait revérifier la déclaration et celles du fichier dont elle dépend                                         |
| Diagnostics         | oui                                   | serveur Lean, déjà affichés                                                                                                                   |

En direct, le serveur ne donne que l'avancement du fichier. Le détail par étape n'est connu qu'après une analyse demandée.

## 2. Un angle mort de l'application actuelle

Une option de débogage de Lean (`debug.skipKernelTC`) permet d'ajouter une déclaration sans contrôle du noyau. Avec elle, un faux théorème `fake : False` a servi à « prouver » `1 = 2`.

- Lean ne signale ni erreur, ni `sorry`, ni axiome.
- L'Explorateur actuel, essayé avec le vrai bridge, affiche **« Validé »**, même après l'analyse des dépendances. Seul le contrôle du noyau y est marqué « non observable ».
- La seconde vérification refuse `fake`, donc ce qui en dépend, avec les deux versions de Lean.

Il faut contourner Lean volontairement : une preuve ordinaire n'est pas concernée.

## 3. Pièges relevés

- **Faux refus** : avec 4.14.0, `native_decide` fait échouer la seconde vérification, faute de code compilé. La vérification d'une copie dans l'environnement complet l'accepte. Un refus ne sera donc affiché comme échec que si les deux méthodes refusent ; sinon, l'étape est « non observable ».
- **Terme incomplet** : le noyau accepte un terme contenant `sorry`. Afficher « confirmé » serait trompeur : l'étape sera « non applicable ».
- **Nom inconnu dans un énoncé** : Lean peut en faire une variable implicite, sans erreur de nom. L'erreur apparaît plus loin, dans la preuve.
- **Erreur avec un terme complet** : `simp [nomInconnu]` peut signaler une erreur et réussir quand même. Les étapes doivent rester indépendantes.
- **Une erreur de syntaxe placée après une déclaration** est rattachée par Lean à la commande suivante.

## 4. Mesures

| Cas                                                                    | Durée                          | Mémoire de pointe |
| ---------------------------------------------------------------------- | ------------------------------ | ----------------- |
| Projet Mathlib, 7 déclarations, bibliothèques en cache                 | 2,6 s                          | 4,95 Go           |
| Même fichier, analyse actuelle de la phase 2                           | 2,6 s                          | 4,67 Go           |
| Seconde vérification d'une déclaration par le noyau                    | 0 à 7 ms                       | —                 |
| 450 déclarations enchaînées, toutes revérifiées avec leurs dépendances | 5,5 s (4.37.1), 7,6 s (4.14.0) | 2,25 Go, 0,84 Go  |

Le dossier du projet Mathlib est resté inchangé.

## 5. Limites

- Les fichiers **importés** ne sont pas revérifiés : un contournement du noyau dans un autre fichier resterait invisible.
- Un `example` n'a pas de constante : terme et noyau « non observables ».
- L'ordre des étapes est une simplification. Lean alterne analyse et élaboration, commande par commande, et résout les noms pendant l'élaboration. La vue devra le dire.
- Une preuve dont la vérification est longue pour le noyau le sera une seconde fois (délai maximal de 180 s).
- Non essayé : Windows, macOS, projet dont le `lakefile` définit des options, autres versions de Lean.

## 6. Plan proposé

1. **Sonde** : ajouter ces observations au mode existant. Un seul lancement donnerait dépendances, axiomes et étapes.
2. **Modèle** : sept étapes, chacune « confirmée », « en cours », « échouée », « non observable » ou « non applicable », avec son origine et son message.
3. **Verdict** : un refus du noyau donne « Erreur ». La carte d'un fichier en tient compte aussi.
4. **Interface** : une bande d'étapes au-dessus de la carte d'un élément, qui ouvre le détail et le message de Lean. Avant l'analyse, seules les étapes connues du serveur sont renseignées.
5. **Tests** : les cas de cet essai avec les deux versions de Lean, dont la fausse preuve et `native_decide`.

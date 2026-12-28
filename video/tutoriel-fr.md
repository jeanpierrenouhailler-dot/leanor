# Lean Visual Lab — narration intégrale

**Langue :** français · **Voix :** Piper `fr-siwis` à vitesse normale · **Parcours :** projet de démonstration `phase0-demo`.

## Introduction

Bienvenue dans Lean Visual Lab. En dix minutes, vous allez partir d’une preuve réelle, la faire examiner par Lean 4, puis découvrir comment l’application rend visibles ses étapes, ses buts et ses limites. Le parcours utilise uniquement le projet de démonstration inclus.

## Découvrir l’application

Lean Visual Lab s’adresse aux personnes qui écrivent ou apprennent des preuves formelles. Son objectif est de rendre leur exécution plus lisible : le code reste au centre, et les informations associées viennent du moteur Lean plutôt que d’une simulation.

L’application est organisée en espaces complémentaires. L’accueil aide à démarrer; l’atelier réunit projet, éditeur et état de preuve; l’Explorateur donne une vue plus large; les autres pages rassemblent apprentissage, documentation, guides et ressources Mathlib.

Pour commencer sans toucher à un projet personnel, ouvrons l’exemple fourni avec l’application. Il contient plusieurs preuves Lean progressives, conservées dans le dépôt. Elles permettent de parcourir l’interface avec des données fictives et reproductibles.

À gauche, le panneau Projet et fichiers indique le projet actif et ses fichiers Lean. Le projet de démonstration est isolé et en lecture seule : cette visite ne modifie aucun fichier de l’application ni aucun travail personnel.

La connexion démarre le véritable moteur Lean associé au projet. L’application ne fabrique pas les verdicts : elle transmet le document au serveur Lean, puis présente les diagnostics et états reçus pour cette version précise du texte.

Choisissons le fichier d’exemples progressifs. Il contient de l’arithmétique, une preuve par cas, des quantificateurs et une récurrence. Nous allons nous concentrer sur le théorème qui échange les deux côtés d’une disjonction.

Synchroniser envoie le contenu actuellement ouvert à Lean. La connexion seule ne suffit pas : cette étape établit quelle version du fichier le moteur est en train d’analyser. Les résultats restent ainsi rattachés au code réellement affiché.

Quand Lean a terminé, le plan du document permet de choisir une déclaration sans parcourir le fichier à la main. Le code de démonstration contient des noms explicites, afin que l’exemple reste facile à retrouver et à discuter.

## Vérifier une preuve avec Lean

Sélectionnons « or_comm_and_demo ». Son objectif est de transformer une preuve de P ou Q, accompagnée de R, en une preuve de deux possibilités : Q et R, ou bien P et R. C’est une petite démonstration, mais elle crée de vraies branches.

Le résultat de vérification est présenté séparément du texte. Ici, l’application affiche ce que Lean a effectivement rapporté pour la déclaration sélectionnée. Si le document change, le statut devient périmé au lieu de laisser croire que l’ancienne réponse valide le nouveau code.

## Lire la preuve pas à pas

Passons à la visualisation interactive. La chronologie suit l’ordre des tactiques dans le fichier et montre les buts avant et après chaque étape. Elle n’invente pas de durée par tactique : Lean ne fournit pas cette mesure dans les réponses utilisées ici.

Dans une preuve par tactiques, le but est la proposition qui reste à démontrer. Les hypothèses disponibles sont affichées à côté. Une tactique peut fermer un but, le remplacer par d’autres, ou échouer; le détail suit les informations que le serveur a rendues observables.

La vue en arbre rend visibles les embranchements plutôt que de les réduire à une liste. Dans cet exemple, l’analyse par cas sépare les situations où P est vraie et où Q est vraie. Chaque branche correspond à un sous-but suivi par Lean.

Cette représentation est utile quand une preuve se divise avec « cases » ou « constructor ». On peut relier une branche à l’étape qui l’a créée, puis comprendre ce qu’il reste à prouver. Une origine que Lean ne permet pas d’identifier est signalée comme non observée.

## Explorer le parcours de validation

L’Explorateur élargit maintenant la perspective. Il peut passer du projet à un fichier, puis à une déclaration, tout en gardant les détails disponibles. Les cartes sont alimentées par les réponses du projet et de Lean, pas par un dessin décoratif.

Le cockpit rassemble les informations principales dans une vue synthétique. Il met côte à côte verdict, étapes de validation, évolution des objectifs, tactiques, dépendances et événements observés, afin de répondre rapidement à la question : que sait-on de cette preuve ?

La couleur n’est jamais la seule indication : chaque état possède un libellé et une provenance. Un élément absent ou non calculé n’est pas remplacé par un zéro. « Non analysé » signifie qu’il manque une étape, pas que Lean a confirmé l’absence de problème.

La chronologie du cockpit distingue les événements vus en direct par l’application de ceux reconstruits depuis la réponse finale de Lean. Les horodatages ne sont donc pas présentés comme une mesure interne du noyau quand Lean ne les a pas fournis.

Une analyse complémentaire des dépendances peut être demandée ici. Elle relance Lean pour examiner les constantes et les axiomes. Pendant la préparation de cette démonstration, la tentative locale n’a pas rendu de résultat exploitable; nous ne présenterons donc pas une carte inventée.

La carte est distincte de la liste des imports et reste explicitement non calculée dans cette session. Son état vide ne signifie pas que la preuve n’a aucune dépendance : il signifie simplement que Lean n’a pas fourni ici la réponse complémentaire.

Le cockpit est pratique pour repérer les points à approfondir, puis revenir à la carte détaillée ou au code. Il ne prouve rien par lui-même. Les états verts sont réservés aux confirmations prévues par le modèle, et l’application préfère signaler une limite plutôt que conclure au-delà des données.

## Continuer à apprendre

Pour apprendre les bases du langage, la page Fondamentaux propose un parcours écrit progressif. Elle contient des exemples résolus, des exercices et des explications d’erreurs fréquentes, avec des états de preuve enregistrés à partir de Lean plutôt qu’écrits à la main.

Le mode pas à pas dévoile le but au fil d’une preuve et aide à relier chaque ligne à son effet. Les exemples sont un support pédagogique distinct d’un fichier utilisateur; ils ne changent pas le verdict de la déclaration que nous venons d’examiner.

La visite guidée et les aides contextuelles peuvent également orienter un premier parcours dans l’interface. Elles mettent en évidence des contrôles existants et expliquent leur rôle; elles ne remplacent ni la connexion à Lean, ni la lecture des résultats.

## Ressources complémentaires

La Bibliothèque donne accès au catalogue Mathlib, à la recherche et à l’index alphabétique lorsque le projet local Mathlib est préparé. Cette ressource est facultative et volumineuse; elle n’est pas nécessaire pour vérifier les exemples Lean de base.

L’état de la Bibliothèque précise si Mathlib est prête ou doit être préparée. La préparation se fait sur l’ordinateur et peut demander plusieurs gigaoctets. Pour cette raison, notre démonstration reste sur le projet léger déjà inclus et n’installe pas Mathlib.

Le menu Guides rassemble des explications documentaires pour les cas plus complexes. Il aide à préparer une analyse et à comprendre les informations que Lean peut fournir, tout en rappelant les limites que l’interface doit rendre visibles.

Ces guides ne lancent pas de compilation à votre place et ne téléchargent pas de projet externe. Ils donnent des repères et des commandes à examiner. La distinction entre documentation, analyse réellement exécutée et résultat vérifié reste importante.

Les paramètres proposent notamment le français ou l’anglais, les thèmes clair ou sombre et les aides de découverte. L’assistant pédagogique est une option séparée : il s’appuie sur un service externe et reste désactivé tant qu’il n’est pas configuré.

Une explication de l’assistant est explicitement marquée comme proposition d’intelligence artificielle. Elle ne modifie ni la preuve, ni le statut Lean. Nous ne renseignons aucune clé et n’appelons aucun service pendant cette démonstration.

## À retenir

Avant de conclure, retenons le principe central : l’application aide à naviguer dans les preuves et à comprendre les réponses du moteur, tandis que Lean demeure l’autorité formelle. Les éléments non observables ou non analysés doivent rester identifiés comme tels.

Vous pouvez maintenant reprendre le projet de démonstration, ouvrir vos propres fichiers après approbation explicite, ou poursuivre avec les Fondamentaux et les Guides. Lean Visual Lab apporte des vues complémentaires, sans remplacer votre environnement Lean.

## Conclusion

Vous avez suivi une preuve depuis le fichier jusqu’aux informations que Lean retourne, puis exploré ses vues de validation. Lean Visual Lab aide à comprendre et à inspecter; il ne remplace pas Lean et ne transforme pas une suggestion d’intelligence artificielle en preuve. Merci pour votre découverte.

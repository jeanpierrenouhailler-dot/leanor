# Audit préalable — Leanor

## Périmètre et sources

Audit du dépôt au 27 décembre 2026, avant l'ajout de la landing page. Sources consultées : `README.md`, `CONTEXT.md`, `CHANGELOG.md`, `docs/architecture/OVERVIEW.md`, les spécifications et rapports de validation, les configurations racine/web/Tauri, les écrans React et les captures existantes de `docs/reports/phase6/`. La version publiée annoncée par le dépôt est la 0.3.0 (26 décembre 2026).

## 1. Description exacte

Le dépôt `leanor` contient **Lean Visual Lab**, une application de bureau Tauri 2 et une interface web React/TypeScript pour explorer des preuves formelles écrites en Lean 4. Elle observe les réponses du vrai moteur Lean et présente les étapes, buts, dépendances et états de validation d'un théorème. Ce n'est ni un vérificateur indépendant de Lean, ni une plateforme SaaS hébergée : la validation formelle reste celle de Lean et de son noyau.

Le produit est en français et en anglais, dispose de thèmes clair et sombre, et combine une interface React/Vite, un bridge local Node.js/Express/WebSocket, des paquets partagés TypeScript et une enveloppe desktop Tauri/Rust. Lean, Elan et Lake sont nécessaires pour vérifier les preuves ; une partie de l'interface et de la documentation reste consultable sans Lean.

## 2. Proposition de valeur

Rendre le travail de preuve Lean plus lisible : suivre une preuve pas à pas, voir ses objectifs et dépendances, comprendre les retours du moteur, et distinguer clairement ce que Lean a confirmé de ce que l'application reconstruit, déduit ou propose. La valeur centrale est la **visualisation explicable avec provenance**, pas l'automatisation de la preuve ni une promesse de validation supplémentaire.

## 3. Utilisateurs visés

- Personnes qui apprennent Lean 4 et souhaitent comprendre objectifs, tactiques et retours du moteur.
- Utilisateurs de Lean/Mathlib qui explorent des déclarations et leurs dépendances.
- Auteurs ou lecteurs de projets Lean qui veulent examiner la validation d'un théorème, d'un fichier ou d'un projet.

Le dépôt ne définit pas de clientèle commerciale, de prix ou de personas validés ; la landing page ne les supposera pas.

## 4. Fonctionnalités opérationnelles documentées

Les éléments ci-dessous sont annoncés comme livrés dans la version 0.3.0 et implémentés dans les écrans et composants du dépôt :

- Connexion du bridge à une session Lean 4, diagnostics, symboles de document, buts et état de preuve issus de Lean.
- Chronologie interactive et visualisation linéaire ou ramifiée des preuves ; inspection de sous-expressions.
- Explorateur de validation pour une déclaration, un fichier ou un projet : pipeline, dépendances, axiomes, cartes et cockpit, filtres/niveaux de détail.
- Exports SVG, PNG, JSON et Markdown, comparaison de versions et journal local borné.
- Atelier de projets et fichiers, avec approbation explicite des espaces de travail externes et protections contre les modifications non enregistrées.
- Bibliothèque Mathlib : exemples, recherche textuelle, index alphabétique, recherche par forme via `#find` lorsqu'une session Lean est connectée.
- Tutoriel des Fondamentaux, guides, documentation/glossaire, parcours et aides contextuelles.
- Assistant pédagogique OpenRouter facultatif ; ses réponses sont signalées comme propositions et ne vérifient jamais une preuve.
- Interface web, application desktop Tauri 2 et paquet Debian/Ubuntu amd64 publié.

## 5. Fonctionnalités livrées avec limites documentées

Ces fonctionnalités existent, mais leur portée ne doit pas être amplifiée dans les textes de présentation :

- La recherche et l'index Mathlib lisent les sources textuelles ; les noms reconstruits peuvent être inexacts. Seul `#check` de Lean confirme un nom.
- La recherche par forme dépend de `#find`, requiert Mathlib et une session Lean, peut prendre plusieurs minutes à sa première exécution et consommer beaucoup de mémoire.
- Le cockpit du projet ne comptabilise que les fichiers analysés pendant la session courante ; il n'y a pas d'analyse globale automatique.
- La chronologie conservée est locale, bornée, et n'est pas partagée entre appareils.
- Les données de dépendances et de temporalité ont les limites explicitement indiquées dans le README : Lean ne fournit pas toutes les dépendances transitives ni l'heure des tactiques.
- L'assistant IA est facultatif, dépend d'OpenRouter et ses propositions ne sont pas des preuves.
- La disponibilité de l'interface web ne signifie pas qu'un service Lean distant est hébergé : le bridge et l'environnement Lean sont locaux au lancement documenté.

## 6. Fonctionnalités absentes ou non établies

- Aucune version publique hébergée de la landing page ni démo web de production n'est configurée ou attestée par les fichiers examinés.
- Aucun compte utilisateur, synchronisation cloud, stockage distant ou service SaaS n'est documenté.
- Aucun installateur de production Windows/macOS n'est annoncé pour la 0.3.0 ; la publication documentée est Debian/Ubuntu amd64.
- Pas de promesse de performances, de disponibilité, de compatibilité universelle ou d'assistance commerciale établie.
- Les guides de préparation de grands projets et certaines intégrations sont documentaires ou conditionnels ; ils ne doivent pas être présentés comme une automatisation effectuée par Leanor.

## 7. Éléments graphiques réutilisables

- Captures réelles de l'application dans `docs/reports/phase6/` et `docs/reports/phase51-visual/after/`, comprenant le cockpit, l'explorateur de validation et des vues mobile/tablette.
- Icône Tauri existante dans `apps/desktop/src-tauri/icons/icon.png` (glyphe bleu sur fond bleu nuit).
- Interface actuelle claire/sombre, accents bleus, statuts de validation verts/bleus/rouges, et polices Plus Jakarta Sans, DM Sans, JetBrains Mono chargées par la page racine.
- Le nom affiché dans l'application et les captures est actuellement **Lean Visual Lab**. Le nom demandé pour cette vitrine est **LEANOR** ; cette différence de marque reste à confirmer par le propriétaire du produit.

Les images de l'interface utilisées par la landing page proviendront directement de ces captures et seront légendées comme des écrans de Lean Visual Lab. Aucune interface factice ne sera présentée comme une capture fonctionnelle.

## 8. Informations manquantes pour une présentation fiable

- Le choix définitif du nom public (LEANOR ou Lean Visual Lab) et son rapport éventuel entre marque et nom de l'application.
- Une URL de démonstration web réellement exploitable et une URL de production pour la landing page.
- La cible de déploiement de la landing page et la procédure de publication correspondante.
- La présence éventuelle de mentions légales, politique de confidentialité, contacts, communauté ou compte social officiels.
- Les plateformes de téléchargement à annoncer au-delà du paquet Debian/Ubuntu publié.

En attendant, les appels à l'action pointent uniquement vers des ressources vérifiées du dépôt et vers la page GitHub de la version publiée ; aucune URL de démonstration ni promesse commerciale ne sera inventée.

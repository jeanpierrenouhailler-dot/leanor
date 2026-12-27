# Identité visuelle — LEANOR

## Intention

Faire ressentir Leanor comme un **atelier d'observation des preuves** : précis et rigoureux comme un outil de travail, mais lisible et accueillant pour apprendre. La page reprend la rigueur visuelle de Lean Visual Lab (bleu, états explicités, typographie technique pour les extraits) et la rend plus éditoriale. Les captures restent celles de l'application réelle.

## Palette

| Rôle              | Couleur   | Usage                                                                          |
| ----------------- | --------- | ------------------------------------------------------------------------------ |
| Encre profonde    | `#142338` | Titres inversés, bandeaux éditoriaux, pied de page                             |
| Bleu Leanor       | `#315FEB` | Liens, actions principales, repères de parcours                                |
| Bleu nuit         | `#0B1428` | Fonds des cadres de captures et des démonstrations                             |
| Papier clair      | `#F5F6F2` | Fond général, respiration des sections                                         |
| Surface           | `#FFFFFF` | Captures encadrées et surfaces de lecture                                      |
| Texte             | `#192536` | Titres et texte courant                                                        |
| Texte secondaire  | `#59677A` | Légendes, descriptions, métadonnées avec un contraste renforcé                 |
| Trait             | `#DDE3EA` | Séparateurs et contours discrets                                               |
| Confirmation Lean | `#168568` | Uniquement pour expliquer une confirmation réellement donnée par le noyau Lean |
| Attention         | `#B7791F` | Réservé à la description des états en attente ou d'avertissement               |

Le vert n'est jamais utilisé comme décoration ni comme promesse générale de preuve correcte. Les couleurs visibles dans les captures font partie des écrans réels de l'application.

## Typographie et hiérarchie

- **Titres : Plus Jakarta Sans**, réutilisée par l'application ; forte taille de titre et interlignage serré pour une entrée éditoriale.
- **Texte : DM Sans**, réutilisée par l'application ; corps confortable, phrases courtes et largeur de lecture maîtrisée.
- **Données et code : JetBrains Mono**, réutilisée par l'application ; utilisée avec parcimonie pour les noms Lean et repères techniques.
- H1 unique dans le hero ; H2 par grande partie éditoriale ; H3 pour les fonctionnalités et questions de FAQ.

## Composants

- **Logo :** glyphe existant de l'application desktop accompagné du mot LEANOR ; le nom de l'interface actuelle, Lean Visual Lab, peut apparaître comme légende des captures.
- **Bouton primaire :** bleu plein, texte blanc, rayon modéré, état de focus très visible ; réservé à une destination vérifiée.
- **Bouton secondaire :** surface transparente ou papier, bordure fine et libellé contrasté.
- **Liens et navigation :** ancres nommées, soulignement ou changement de contraste au survol, focus clavier non masqué.
- **Captures :** image réelle avec bordure, ombre légère et légende descriptive ; liens ouvrant l'image complète.
- **Panneaux de contenu :** composition alternée et asymétrique plutôt qu'une grille uniforme de cartes.
- **Rayons :** 18–26 px pour les panneaux de capture, 10–14 px pour les contrôles ; les pastilles restent réservées aux étiquettes.
- **Profondeur :** traits et une ombre large très douce sur les écrans ; pas d'ombres empilées ni de dégradés décoratifs.
- **Icônes :** pictogrammes Lucide déjà présents dans le dépôt, complétés par l'icône officielle ; aucun emoji comme icône d'interface.

## Mouvement et responsive

Révélation légère des sections avec `IntersectionObserver`, interactions de boutons et navigation animées sur de courtes durées. Aucune animation n'est nécessaire pour lire ou comprendre la page. `prefers-reduced-motion: reduce` désactive les défilements et transitions non essentiels. Le menu mobile reste accessible au clavier et se ferme après navigation.

La mise en page passe d'une composition éditoriale à deux colonnes sur grand écran à des sections empilées, images cadrées et actions pleine largeur sur petit écran. Les captures importantes restent accessibles en plein format.

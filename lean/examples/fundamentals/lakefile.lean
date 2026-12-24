import Lake
open Lake DSL

-- Les Fondamentaux de Lean : les exemples du tutoriel de Lean Visual Lab.
-- Mathlib est fixé au commit avec lequel les exemples ont été vérifiés.
package fondamentaux

require mathlib from git
  "https://github.com/leanprover-community/mathlib4" @ "dee8aebd1fb112149d288e7514efd6949189b4e1"

-- Chaque exemple est un module indépendant (aucun ne dépend d'un autre).
@[default_target]
lean_lib Fondamentaux where
  globs := #[.submodules `Fondamentaux]

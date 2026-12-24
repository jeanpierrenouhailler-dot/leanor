-- Les Fondamentaux de Lean — exemple « anatomy ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
/-! # Mon premier fichier Lean
Un commentaire de module : il décrit le fichier entier. -/

namespace Fondamentaux          -- les noms suivants commencent par « Fondamentaux. »

/-- Le double d'un entier naturel (docstring : affichée au survol). -/
def double (n : Nat) : Nat := 2 * n

#eval double 21                 -- Lean calcule et affiche le résultat

/-- Un énoncé et sa preuve. -/
theorem double_zero : double 0 = 0 := by
  rfl                           -- « les deux côtés sont égaux par définition »

example : double 3 = 6 := rfl   -- une preuve sans nom

end Fondamentaux                -- referme le namespace

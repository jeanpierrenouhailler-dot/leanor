-- Les Fondamentaux de Lean — exemple « ex9 ». Énoncé d’exercice : remplacez `sorry` par une preuve.
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
def retourner {α : Type} : List α → List α
  | [] => []
  | x :: xs => retourner xs ++ [x]

theorem longueur_retourner {α : Type} (l : List α) :
    (retourner l).length = l.length := by
  sorry

-- Les Fondamentaux de Lean — exemple « ex6 ». Énoncé d’exercice : remplacez `sorry` par une preuve.
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
def somme : List Nat → Nat
  | [] => 0
  | x :: xs => x + somme xs

theorem somme_append (l₁ l₂ : List Nat) :
    somme (l₁ ++ l₂) = somme l₁ + somme l₂ := by
  sorry

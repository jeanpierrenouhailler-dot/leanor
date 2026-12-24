-- Les Fondamentaux de Lean — exemple « ex3 ». Énoncé d’exercice : remplacez `sorry` par une preuve.
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
def double (n : Nat) : Nat := 2 * n

theorem ex3 (n : Nat) : double n = n + n := by
  sorry

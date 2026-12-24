-- Les Fondamentaux de Lean — exemple « tacticRw ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
example (a b c : Nat) (h₁ : a = b) (h₂ : b = c) : a = c := by
  rw [h₁]
  rw [h₂]

example (a b : Nat) : a + b = b + a := by
  rw [Nat.add_comm]

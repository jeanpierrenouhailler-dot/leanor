-- Les Fondamentaux de Lean — exemple « proofCalc ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
example (a b c : Nat) (h₁ : a = b + 1) (h₂ : b = c * 2) : a = 2 * c + 1 :=
  calc a = b + 1     := h₁
    _ = c * 2 + 1    := by rw [h₂]
    _ = 2 * c + 1    := by rw [Nat.mul_comm]

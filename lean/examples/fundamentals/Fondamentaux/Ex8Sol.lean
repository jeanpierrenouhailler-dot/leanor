-- Les Fondamentaux de Lean — exemple « ex8Sol ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
example (a b c : Nat) (h₁ : a ≤ b) (h₂ : b < c) : a + 1 ≤ c := by
  calc a + 1 ≤ b + 1 := Nat.add_le_add_right h₁ 1
    _ ≤ c := h₂

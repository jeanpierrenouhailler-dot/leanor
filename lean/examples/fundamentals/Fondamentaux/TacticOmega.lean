-- Les Fondamentaux de Lean — exemple « tacticOmega ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
example (a b : Nat) (h : a < b) : a + 1 ≤ b := by
  omega

example (x y : Int) (h₁ : x + y = 10) (h₂ : x - y = 2) : x = 6 := by
  omega

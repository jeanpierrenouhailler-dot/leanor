-- Les Fondamentaux de Lean — exemple « tacticRfl ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
example : 2 + 3 = 5 := by
  rfl

example (n : Nat) : n + 0 = n := by
  rfl

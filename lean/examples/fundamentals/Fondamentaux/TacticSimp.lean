-- Les Fondamentaux de Lean — exemple « tacticSimp ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
example (l : List Nat) : (l ++ []).length = l.length := by
  simp

example (a b : Nat) (h : a = b) : a + 0 = b := by
  simp
  exact h

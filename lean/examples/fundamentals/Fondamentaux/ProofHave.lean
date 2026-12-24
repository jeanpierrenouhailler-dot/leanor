-- Les Fondamentaux de Lean — exemple « proofHave ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
example (a b : Nat) (h : a = b + 2) : a > 1 := by
  have hb : b + 2 > 1 := by omega
  rw [h]
  exact hb

-- Les Fondamentaux de Lean — exemple « proofSuffices ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
example (n : Nat) (h : n > 5) : n ≠ 0 := by
  suffices h2 : n > 0 by omega
  omega

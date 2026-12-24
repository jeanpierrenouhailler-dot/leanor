-- Les Fondamentaux de Lean — exemple « ex3Sol ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
def double (n : Nat) : Nat := 2 * n

theorem ex3 (n : Nat) : double n = n + n := by
  unfold double
  omega

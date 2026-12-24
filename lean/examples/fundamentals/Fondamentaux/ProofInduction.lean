-- Les Fondamentaux de Lean — exemple « proofInduction ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
theorem zero_add' (n : Nat) : 0 + n = n := by
  induction n with
  | zero =>
    rfl
  | succ k ih =>
    rw [Nat.add_succ]
    rw [ih]

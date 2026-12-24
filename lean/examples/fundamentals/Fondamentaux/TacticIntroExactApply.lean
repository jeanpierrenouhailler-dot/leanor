-- Les Fondamentaux de Lean — exemple « tacticIntroExactApply ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
example (P Q R : Prop) (hpq : P → Q) (hqr : Q → R) : P → R := by
  intro hp
  apply hqr
  apply hpq
  exact hp

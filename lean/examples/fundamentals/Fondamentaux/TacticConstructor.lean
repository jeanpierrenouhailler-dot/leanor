-- Les Fondamentaux de Lean — exemple « tacticConstructor ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
example (P Q : Prop) (hp : P) (hq : Q) : P ∧ Q := by
  constructor
  · exact hp
  · exact hq

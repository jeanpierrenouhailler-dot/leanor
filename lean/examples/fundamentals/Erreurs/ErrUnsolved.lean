-- Les Fondamentaux de Lean — exemple « errUnsolved ». Lean doit refuser ce fichier : il illustre une erreur fréquente.
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
example (P Q : Prop) (hp : P) (hq : Q) : P ∧ Q := by
  constructor
  exact hp

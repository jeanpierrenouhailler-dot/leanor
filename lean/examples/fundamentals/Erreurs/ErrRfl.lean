-- Les Fondamentaux de Lean — exemple « errRfl ». Lean doit refuser ce fichier : il illustre une erreur fréquente.
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
example (a b : Nat) : a + b = b + a := by
  rfl

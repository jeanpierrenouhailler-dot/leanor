-- Les Fondamentaux de Lean — exemple « errAutoImplicit ». Lean doit refuser ce fichier : il illustre une erreur fréquente.
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
example (x : ℝ) : x + 0 = x := by
  simp

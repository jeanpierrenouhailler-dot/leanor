-- Les Fondamentaux de Lean — exemple « ex7 ». Énoncé d’exercice : remplacez `sorry` par une preuve.
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
theorem longueur_map {α β : Type} (f : α → β) (l : List α) :
    (l.map f).length = l.length := by
  sorry

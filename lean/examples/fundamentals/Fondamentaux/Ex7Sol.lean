-- Les Fondamentaux de Lean — exemple « ex7Sol ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
theorem longueur_map {α β : Type} (f : α → β) (l : List α) :
    (l.map f).length = l.length := by
  induction l with
  | nil =>
    rfl
  | cons x xs ih =>
    simp only [List.map, List.length]
    rw [ih]

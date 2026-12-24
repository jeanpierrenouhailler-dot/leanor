-- Les Fondamentaux de Lean — exemple « ex9Sol ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
def retourner {α : Type} : List α → List α
  | [] => []
  | x :: xs => retourner xs ++ [x]

theorem longueur_retourner {α : Type} (l : List α) :
    (retourner l).length = l.length := by
  induction l with
  | nil =>
    rfl
  | cons x xs ih =>
    have h : (retourner (x :: xs)).length = (retourner xs).length + 1 := by
      simp [retourner]
    rw [h, ih]
    rfl

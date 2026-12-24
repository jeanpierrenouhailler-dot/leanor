-- Les Fondamentaux de Lean — exemple « classes ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
class Taille (α : Type) where
  taille : α → Nat

instance : Taille String where
  taille s := s.length

instance {α : Type} : Taille (List α) where
  taille l := l.length

#eval Taille.taille "Lean"
#eval Taille.taille [true, false, true]

structure Point where
  x : Int
  y : Int
  deriving Repr

instance : Add Point where
  add a b := ⟨a.x + b.x, a.y + b.y⟩

#eval (⟨1, 2⟩ : Point) + ⟨10, 20⟩

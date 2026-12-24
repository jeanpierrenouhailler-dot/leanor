-- Les Fondamentaux de Lean — exemple « structures ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
structure Point where
  x : Int
  y : Int
  deriving Repr

def origine : Point := { x := 0, y := 0 }
def p : Point := ⟨3, -4⟩

def Point.add (a b : Point) : Point := ⟨a.x + b.x, a.y + b.y⟩

#eval p.x
#eval p.add p
#eval origine

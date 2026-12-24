-- Les Fondamentaux de Lean — exemple « dataStructures ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
-- List : une suite finie d'éléments du même type
#eval [3, 1, 2].reverse
#eval [3, 1, 2].head?          -- Option : il y a peut-être une tête
#eval ([] : List Nat).head?

-- Option : une valeur ou rien
def diviser (a b : Nat) : Option Nat :=
  if b = 0 then none else some (a / b)

#eval diviser 10 2
#eval diviser 10 0

-- Prod : un couple
def couple : Nat × String := (1, "un")
#eval couple.1
#eval couple.2

-- Sigma : un couple dont le type du second dépend du premier
def borne : (n : Nat) × Fin (n + 1) := ⟨3, 2⟩
#eval borne.1
#eval borne.2

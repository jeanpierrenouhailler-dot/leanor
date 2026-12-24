-- Les Fondamentaux de Lean — exemple « optionMonad ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
def diviser (a b : Nat) : Option Nat :=
  if b = 0 then none else some (a / b)

-- do enchaîne les calculs et s'arrête au premier « none »
def calcul (a b c : Nat) : Option Nat := do
  let x ← diviser a b
  let y ← diviser x c
  return x + y

#eval calcul 100 5 2
#eval calcul 100 0 2

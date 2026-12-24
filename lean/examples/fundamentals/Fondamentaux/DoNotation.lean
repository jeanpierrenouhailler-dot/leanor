-- Les Fondamentaux de Lean — exemple « doNotation ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
def sommeJusqua (n : Nat) : Nat := Id.run do
  let mut total := 0
  for i in [0:n+1] do
    total := total + i
  return total

#eval sommeJusqua 100

def main : IO Unit := do
  let nom := "Lean"
  IO.println s!"Bonjour, {nom} !"
  for i in [1, 2, 3] do
    IO.println s!"étape {i}"

#eval main

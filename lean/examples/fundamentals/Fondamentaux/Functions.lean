-- Les Fondamentaux de Lean — exemple « functions ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
def f (x : Nat) : Nat := x + 1

def ajouter (x y : Nat) : Nat := x + y

#eval f 41
#eval ajouter 2 3
#eval (ajouter 10) 5                      -- application partielle
#eval List.map (fun x => x * x) [1, 2, 3]
#eval [1, 2, 3].map (· * 10)              -- « · » : l'argument
#check ajouter 10

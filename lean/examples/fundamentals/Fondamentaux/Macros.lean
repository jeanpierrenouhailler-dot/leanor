-- Les Fondamentaux de Lean — exemple « macros ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
-- Une nouvelle tactique : essaie rfl, puis simp, puis omega
macro "mon_auto" : tactic => `(tactic| first | rfl | simp | omega)

example : 2 + 2 = 4 := by mon_auto
example (l : List Nat) : (l ++ []).length = l.length := by mon_auto
example (a b : Nat) (h : a < b) : a ≤ b := by mon_auto

-- Une notation
infixl:65 " +++ " => fun (a b : Nat) => a + b + 1
#eval 1 +++ 2

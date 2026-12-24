-- Les Fondamentaux de Lean — exemple « defTheoremExample ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
def carre (n : Nat) : Nat := n * n        -- une définition (un programme)

theorem carre_deux : carre 2 = 4 := rfl   -- un théorème, qui a un nom

example : carre 3 = 9 := rfl              -- un exemple : prouvé, puis oublié

#eval carre 12
#check carre_deux

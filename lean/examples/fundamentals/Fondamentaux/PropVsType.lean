-- Les Fondamentaux de Lean — exemple « propVsType ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
#check 2 + 2 = 4            -- un énoncé : son type est Prop
#check Nat                  -- un type de données : son type est Type
#check Prop
#check Type

theorem deux_deux : 2 + 2 = 4 := rfl
#check deux_deux            -- une preuve : son type est l'énoncé

#eval decide (2 + 2 = 4)    -- Bool : un calcul qui répond true ou false

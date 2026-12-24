-- Les Fondamentaux de Lean — exemple « implicitArgs ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
def identite {α : Type} (a : α) : α := a

#eval identite 7
#eval identite "sept"
#check @identite

-- Les Fondamentaux de Lean — exemple « errTermination ». Lean doit refuser ce fichier : il illustre une erreur fréquente.
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
def boucle (n : Nat) : Nat := boucle (n + 1)

-- Les Fondamentaux de Lean — exemple « aesopDecide ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
import Mathlib

example (P Q R : Prop) (hp : P) (hpq : P → Q) (hqr : Q → R) : R ∧ P := by
  aesop

example : 2 ^ 10 = 1024 := by decide

example : Nat.Prime 97 := by norm_num

-- Les Fondamentaux de Lean — exemple « mathlibClassics ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
import Mathlib

-- Commutativité, dans tout anneau commutatif
example (a b : ℝ) : a * b = b * a := mul_comm a b

-- Inégalité triangulaire pour la valeur absolue
example (x y : ℝ) : |x + y| ≤ |x| + |y| := abs_add_le x y

-- Un carré est positif ou nul
example (x : ℝ) : 0 ≤ x ^ 2 := sq_nonneg x

-- Il y a une infinité de nombres premiers
example (n : ℕ) : ∃ p, n ≤ p ∧ Nat.Prime p := Nat.exists_infinite_primes n

#check @abs_add_le

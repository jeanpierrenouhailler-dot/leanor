-- Les Fondamentaux de Lean — exemple « mathlibTactics ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
import Mathlib

example : (2 : ℝ) ^ 10 = 1024 := by norm_num

example (x y : ℝ) : (x + y) ^ 2 = x ^ 2 + 2 * x * y + y ^ 2 := by ring

example (x y : ℝ) (h₁ : x < y) (h₂ : y < 3) : x < 3 := by linarith

example (x : ℝ) : 0 < x ^ 2 + 1 := by positivity

example (n : ℕ) (h : 2 ≤ n) : n ≠ 1 := by omega

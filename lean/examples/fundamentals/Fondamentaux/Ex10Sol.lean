-- Les Fondamentaux de Lean — exemple « ex10Sol ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
import Mathlib

example (x : ℝ) (h : 1 ≤ x) : x ≤ x ^ 2 := by
  nlinarith [h]

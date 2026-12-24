-- Les Fondamentaux de Lean — exemple « proofCases ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
example (b : Bool) : (b && true) = b := by
  cases b
  · rfl
  · rfl

example (P Q : Prop) : P ∨ Q → Q ∨ P := by
  intro h
  cases h with
  | inl hp =>
    exact Or.inr hp
  | inr hq =>
    exact Or.inl hq

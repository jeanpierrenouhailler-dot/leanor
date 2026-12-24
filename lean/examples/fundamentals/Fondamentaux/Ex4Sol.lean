-- Les Fondamentaux de Lean — exemple « ex4Sol ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
example (P Q : Prop) : P ∧ Q → Q ∧ P := by
  intro h
  obtain ⟨hp, hq⟩ := h
  exact ⟨hq, hp⟩

-- Les Fondamentaux de Lean — exemple « logic ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
variable (P Q : Prop)

-- Implication : une fonction des preuves de P vers les preuves de Q
example (hp : P) (hpq : P → Q) : Q := hpq hp

-- Et : un couple de preuves
example (hp : P) (hq : Q) : P ∧ Q := ⟨hp, hq⟩

-- Ou : une preuve de l'un des deux côtés
example (hq : Q) : P ∨ Q := Or.inr hq

-- Équivalence : deux implications
example : P ∧ Q ↔ Q ∧ P :=
  ⟨fun ⟨hp, hq⟩ => ⟨hq, hp⟩, fun ⟨hq, hp⟩ => ⟨hp, hq⟩⟩

-- Négation : ¬P signifie P → False
example (hp : P) : ¬¬P := fun hnp => hnp hp

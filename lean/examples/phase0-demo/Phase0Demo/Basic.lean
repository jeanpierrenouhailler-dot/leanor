namespace Phase0Demo

/-- Proof by definitional equality (`rfl`). -/
theorem add_zero_demo (n : Nat) :
    n + 0 = n := by
  rfl

/-- Proof introducing two hypotheses and closing by `exact`. -/
theorem implication_demo (P Q : Prop) :
    P → Q → P := by
  intro hP
  intro hQ
  exact hP

/-- Simple tactic proof rewriting with a standard Nat lemma. -/
theorem zero_add_demo (n : Nat) :
    0 + n = n := by
  rw [Nat.zero_add]

/-- Proof manipulating explicit hypotheses (`modus ponens`). -/
theorem modus_ponens_demo (P Q : Prop) (hP : P) (hPQ : P → Q) :
    Q := by
  apply hPQ
  exact hP

/-- Proof splitting into two sibling subgoals closed in separate branches (`constructor`). -/
theorem and_intro_demo (P Q : Prop) (hP : P) (hQ : Q) :
    P ∧ Q := by
  constructor
  exact hP
  exact hQ

end Phase0Demo

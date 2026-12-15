namespace Phase0Demo.Progressive

/-- Level 1 (Arithmetic): proof by rewriting (`rw`) with standard `Nat` identities. -/
theorem arith_reorder_demo (a b : Nat) :
    (0 + a) + b = b + a := by
  rw [Nat.zero_add]
  rw [Nat.add_comm]

/-- Level 2 (Branching): case analysis (`cases`) on disjunction and conjunction splits (`constructor`). -/
theorem or_comm_and_demo (P Q R : Prop) (h : P ∨ Q) (hR : R) :
    (Q ∧ R) ∨ (P ∧ R) := by
  cases h with
  | inl hp =>
    right
    constructor
    exact hp
    exact hR
  | inr hq =>
    left
    constructor
    exact hq
    exact hR

/-- Level 3 (Quantifiers): universal introduction (`intro`) and existential witness (`refine`). -/
theorem quantifiers_demo :
    ∀ n : Nat, ∃ m : Nat, n + 0 = m ∧ m = 0 + n := by
  intro n
  refine ⟨n, ?_, ?_⟩
  · rfl
  · rw [Nat.zero_add]

/-- Level 4 (Induction): structural induction on `Nat` with base and inductive branches. -/
theorem zero_add_induction_demo (n : Nat) :
    0 + n = n := by
  induction n with
  | zero =>
    rfl
  | succ k ih =>
    rw [Nat.add_succ, ih]

end Phase0Demo.Progressive

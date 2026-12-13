namespace Phase0Demo.Errors

/-- Intentional controlled error: unsolved goal to verify real Lean 4 LSP diagnostics. -/
theorem intentional_unsolved_goal (P Q : Prop) (hP : P) :
    Q := by
  -- Intentionally left incomplete without `sorry` so Lean emits an error diagnostic
  have _keep : P := hP

end Phase0Demo.Errors

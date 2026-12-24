-- Les Fondamentaux de Lean — exemple « recursionMatch ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
def fib : Nat → Nat
  | 0 => 0
  | 1 => 1
  | n + 2 => fib n + fib (n + 1)

#eval (List.range 10).map fib

def estVide {α : Type} (l : List α) : Bool :=
  match l with
  | [] => true
  | _ :: _ => false

#eval estVide ([] : List Nat)

-- Une récursion qui n'est pas structurelle : on dit pourquoi elle termine
def chiffres (n : Nat) : Nat :=
  if n < 10 then 1 else 1 + chiffres (n / 10)
termination_by n
decreasing_by omega

#eval chiffres 2026

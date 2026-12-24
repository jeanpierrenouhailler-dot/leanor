/**
 * Lean code of the "Lean fundamentals" tutorial.
 *
 * Every example is compiled by the real Lean 4 compiler with
 * `npm run tutorial:check` (scripts/fundamentals): the check fails when an
 * example does not behave as `expect` says, or when Lean's answers differ
 * from the ones recorded in `learnRecorded.json`. That file is written only
 * by `npm run tutorial:check -- --record`, from Lean's own messages: the
 * outputs and proof states shown in the page are never written by hand.
 * `npm run tutorial:export` writes the examples as the Lean project
 * `lean/examples/fundamentals`.
 */

export type LearnLocaleText = string | { fr: string; en: string };

export interface LearnExample {
  /** Lean source shown to the reader, in one or both languages. */
  code: LearnLocaleText;
  /** Needs `import Mathlib` (checked against the mathlib-demo project). */
  mathlib?: boolean;
  /** What Lean must do with the file. */
  expect: 'ok' | 'error' | 'sorry';
  /** Lines (1-based) before which the proof state is recorded and shown. */
  goalLines?: number[];
}

export interface LearnRecordedExample {
  /** Lean's messages: informations as they are, others prefixed by `warning: ` or `error: `. */
  output: string;
  /** Proof state before each line of `goalLines`. */
  goals: { line: number; state: string }[];
}

export interface LearnRecord {
  testedWith: { lean: string; mathlibRev: string | null; checkedOn: string };
  examples: Record<string, Partial<Record<'fr' | 'en', LearnRecordedExample>>>;
}

/** Toolchain the core examples are checked with. */
export const LEARN_TOOLCHAIN = 'leanprover/lean4:v4.37.0-rc2';

export const LEARN_EXAMPLES: Record<string, LearnExample> = {
  // ── Chapter 3 — first steps ────────────────────────────────────────────
  anatomy: {
    code: {
      fr: `/-! # Mon premier fichier Lean
Un commentaire de module : il décrit le fichier entier. -/

namespace Fondamentaux          -- les noms suivants commencent par « Fondamentaux. »

/-- Le double d'un entier naturel (docstring : affichée au survol). -/
def double (n : Nat) : Nat := 2 * n

#eval double 21                 -- Lean calcule et affiche le résultat

/-- Un énoncé et sa preuve. -/
theorem double_zero : double 0 = 0 := by
  rfl                           -- « les deux côtés sont égaux par définition »

example : double 3 = 6 := rfl   -- une preuve sans nom

end Fondamentaux                -- referme le namespace`,
      en: `/-! # My first Lean file
A module comment: it describes the whole file. -/

namespace Fondamentaux          -- the next names start with "Fondamentaux."

/-- Twice a natural number (docstring: shown on hover). -/
def double (n : Nat) : Nat := 2 * n

#eval double 21                 -- Lean computes and prints the result

/-- A statement and its proof. -/
theorem double_zero : double 0 = 0 := by
  rfl                           -- "both sides are equal by definition"

example : double 3 = 6 := rfl   -- a proof without a name

end Fondamentaux                -- closes the namespace`,
    },
    expect: 'ok',
  },
  hello: {
    code: `#eval "Bonjour, Lean !"
#eval 2 + 3 * 4
#eval String.append "Lean " "4"
#eval s!"2 + 2 = {2 + 2}"`,
    expect: 'ok',
  },
  check: {
    code: `#check 1 + 1
#check "abc"
#check Nat
#check fun (x : Nat) => x + 1
#check Nat.add_comm`,
    expect: 'ok',
  },
  defTheoremExample: {
    code: {
      fr: `def carre (n : Nat) : Nat := n * n        -- une définition (un programme)

theorem carre_deux : carre 2 = 4 := rfl   -- un théorème, qui a un nom

example : carre 3 = 9 := rfl              -- un exemple : prouvé, puis oublié

#eval carre 12
#check carre_deux`,
      en: `def carre (n : Nat) : Nat := n * n        -- a definition (a program)

theorem carre_deux : carre 2 = 4 := rfl   -- a theorem, which has a name

example : carre 3 = 9 := rfl              -- an example: proved, then forgotten

#eval carre 12
#check carre_deux`,
    },
    expect: 'ok',
  },
  baseTypes: {
    code: `#eval (7 : Nat) / 2
#eval (7 : Nat) % 2
#eval (5 : Nat) - 8
#eval (5 : Int) - 8
#eval true && !false
#eval "Lean".length
#eval [1, 2, 3] ++ [4]
#eval [1, 2, 3].length`,
    expect: 'ok',
  },

  // ── Chapter 4 — the language ───────────────────────────────────────────
  functions: {
    code: {
      fr: `def f (x : Nat) : Nat := x + 1

def ajouter (x y : Nat) : Nat := x + y

#eval f 41
#eval ajouter 2 3
#eval (ajouter 10) 5                      -- application partielle
#eval List.map (fun x => x * x) [1, 2, 3]
#eval [1, 2, 3].map (· * 10)              -- « · » : l'argument
#check ajouter 10`,
      en: `def f (x : Nat) : Nat := x + 1

def ajouter (x y : Nat) : Nat := x + y

#eval f 41
#eval ajouter 2 3
#eval (ajouter 10) 5                      -- partial application
#eval List.map (fun x => x * x) [1, 2, 3]
#eval [1, 2, 3].map (· * 10)              -- "·": the argument
#check ajouter 10`,
    },
    expect: 'ok',
  },
  implicitArgs: {
    code: `def identite {α : Type} (a : α) : α := a

#eval identite 7
#eval identite "sept"
#check @identite`,
    expect: 'ok',
  },
  dataStructures: {
    code: {
      fr: `-- List : une suite finie d'éléments du même type
#eval [3, 1, 2].reverse
#eval [3, 1, 2].head?          -- Option : il y a peut-être une tête
#eval ([] : List Nat).head?

-- Option : une valeur ou rien
def diviser (a b : Nat) : Option Nat :=
  if b = 0 then none else some (a / b)

#eval diviser 10 2
#eval diviser 10 0

-- Prod : un couple
def couple : Nat × String := (1, "un")
#eval couple.1
#eval couple.2

-- Sigma : un couple dont le type du second dépend du premier
def borne : (n : Nat) × Fin (n + 1) := ⟨3, 2⟩
#eval borne.1
#eval borne.2`,
      en: `-- List: a finite sequence of elements of the same type
#eval [3, 1, 2].reverse
#eval [3, 1, 2].head?          -- Option: there may be a head
#eval ([] : List Nat).head?

-- Option: a value or nothing
def diviser (a b : Nat) : Option Nat :=
  if b = 0 then none else some (a / b)

#eval diviser 10 2
#eval diviser 10 0

-- Prod: a pair
def couple : Nat × String := (1, "un")
#eval couple.1
#eval couple.2

-- Sigma: a pair whose second type depends on the first
def borne : (n : Nat) × Fin (n + 1) := ⟨3, 2⟩
#eval borne.1
#eval borne.2`,
    },
    expect: 'ok',
  },
  structures: {
    code: `structure Point where
  x : Int
  y : Int
  deriving Repr

def origine : Point := { x := 0, y := 0 }
def p : Point := ⟨3, -4⟩

def Point.add (a b : Point) : Point := ⟨a.x + b.x, a.y + b.y⟩

#eval p.x
#eval p.add p
#eval origine`,
    expect: 'ok',
  },
  classes: {
    code: `class Taille (α : Type) where
  taille : α → Nat

instance : Taille String where
  taille s := s.length

instance {α : Type} : Taille (List α) where
  taille l := l.length

#eval Taille.taille "Lean"
#eval Taille.taille [true, false, true]

structure Point where
  x : Int
  y : Int
  deriving Repr

instance : Add Point where
  add a b := ⟨a.x + b.x, a.y + b.y⟩

#eval (⟨1, 2⟩ : Point) + ⟨10, 20⟩`,
    expect: 'ok',
  },
  propVsType: {
    code: {
      fr: `#check 2 + 2 = 4            -- un énoncé : son type est Prop
#check Nat                  -- un type de données : son type est Type
#check Prop
#check Type

theorem deux_deux : 2 + 2 = 4 := rfl
#check deux_deux            -- une preuve : son type est l'énoncé

#eval decide (2 + 2 = 4)    -- Bool : un calcul qui répond true ou false`,
      en: `#check 2 + 2 = 4            -- a statement: its type is Prop
#check Nat                  -- a data type: its type is Type
#check Prop
#check Type

theorem deux_deux : 2 + 2 = 4 := rfl
#check deux_deux            -- a proof: its type is the statement

#eval decide (2 + 2 = 4)    -- Bool: a computation that answers true or false`,
    },
    expect: 'ok',
  },
  quantifiers: {
    code: {
      fr: `-- ∀ : une fonction qui, pour chaque n, donne une preuve
example : ∀ n : Nat, n + 0 = n := fun n => Nat.add_zero n

-- ∃ : un témoin, puis la preuve qu'il convient
example : ∃ n : Nat, n + n = 6 := ⟨3, rfl⟩

-- Les deux ensemble
example : ∀ n : Nat, ∃ m : Nat, m > n := fun n => ⟨n + 1, Nat.lt_succ_self n⟩`,
      en: `-- ∀: a function that gives a proof for each n
example : ∀ n : Nat, n + 0 = n := fun n => Nat.add_zero n

-- ∃: a witness, then the proof that it works
example : ∃ n : Nat, n + n = 6 := ⟨3, rfl⟩

-- Both together
example : ∀ n : Nat, ∃ m : Nat, m > n := fun n => ⟨n + 1, Nat.lt_succ_self n⟩`,
    },
    expect: 'ok',
  },
  logic: {
    code: {
      fr: `variable (P Q : Prop)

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
example (hp : P) : ¬¬P := fun hnp => hnp hp`,
      en: `variable (P Q : Prop)

-- Implication: a function from proofs of P to proofs of Q
example (hp : P) (hpq : P → Q) : Q := hpq hp

-- And: a pair of proofs
example (hp : P) (hq : Q) : P ∧ Q := ⟨hp, hq⟩

-- Or: a proof of one of the two sides
example (hq : Q) : P ∨ Q := Or.inr hq

-- Iff: two implications
example : P ∧ Q ↔ Q ∧ P :=
  ⟨fun ⟨hp, hq⟩ => ⟨hq, hp⟩, fun ⟨hq, hp⟩ => ⟨hp, hq⟩⟩

-- Negation: ¬P means P → False
example (hp : P) : ¬¬P := fun hnp => hnp hp`,
    },
    expect: 'ok',
  },

  // ── Chapter 5 — proofs ─────────────────────────────────────────────────
  tacticRfl: {
    code: `example : 2 + 3 = 5 := by
  rfl

example (n : Nat) : n + 0 = n := by
  rfl`,
    expect: 'ok',
  },
  tacticSimp: {
    code: `example (l : List Nat) : (l ++ []).length = l.length := by
  simp

example (a b : Nat) (h : a = b) : a + 0 = b := by
  simp
  exact h`,
    expect: 'ok',
    goalLines: [5, 6],
  },
  tacticRw: {
    code: `example (a b c : Nat) (h₁ : a = b) (h₂ : b = c) : a = c := by
  rw [h₁]
  rw [h₂]

example (a b : Nat) : a + b = b + a := by
  rw [Nat.add_comm]`,
    expect: 'ok',
    goalLines: [2, 3],
  },
  tacticIntroExactApply: {
    code: `example (P Q R : Prop) (hpq : P → Q) (hqr : Q → R) : P → R := by
  intro hp
  apply hqr
  apply hpq
  exact hp`,
    expect: 'ok',
    goalLines: [2, 3, 4, 5],
  },
  tacticConstructor: {
    code: `example (P Q : Prop) (hp : P) (hq : Q) : P ∧ Q := by
  constructor
  · exact hp
  · exact hq`,
    expect: 'ok',
    goalLines: [2],
  },
  tacticOmega: {
    code: `example (a b : Nat) (h : a < b) : a + 1 ≤ b := by
  omega

example (x y : Int) (h₁ : x + y = 10) (h₂ : x - y = 2) : x = 6 := by
  omega`,
    expect: 'ok',
  },
  proofInduction: {
    code: `theorem zero_add' (n : Nat) : 0 + n = n := by
  induction n with
  | zero =>
    rfl
  | succ k ih =>
    rw [Nat.add_succ]
    rw [ih]`,
    expect: 'ok',
    goalLines: [2, 4, 6, 7],
  },
  proofCases: {
    code: `example (b : Bool) : (b && true) = b := by
  cases b
  · rfl
  · rfl

example (P Q : Prop) : P ∨ Q → Q ∨ P := by
  intro h
  cases h with
  | inl hp =>
    exact Or.inr hp
  | inr hq =>
    exact Or.inl hq`,
    expect: 'ok',
    goalLines: [2, 8, 10, 12],
  },
  proofHave: {
    code: `example (a b : Nat) (h : a = b + 2) : a > 1 := by
  have hb : b + 2 > 1 := by omega
  rw [h]
  exact hb`,
    expect: 'ok',
    goalLines: [3, 4],
  },
  proofSuffices: {
    code: `example (n : Nat) (h : n > 5) : n ≠ 0 := by
  suffices h2 : n > 0 by omega
  omega`,
    expect: 'ok',
    goalLines: [3],
  },
  proofCalc: {
    code: `example (a b c : Nat) (h₁ : a = b + 1) (h₂ : b = c * 2) : a = 2 * c + 1 :=
  calc a = b + 1     := h₁
    _ = c * 2 + 1    := by rw [h₂]
    _ = 2 * c + 1    := by rw [Nat.mul_comm]`,
    expect: 'ok',
  },
  readStatement: {
    code: `#check @Nat.le_of_lt_succ
#check @List.length_append`,
    expect: 'ok',
  },

  // ── Chapter 6 — Mathlib ────────────────────────────────────────────────
  mathlibExact: {
    code: `import Mathlib

example (a b : ℕ) : a + b = b + a := by
  exact?`,
    mathlib: true,
    expect: 'ok',
  },
  mathlibClassics: {
    code: `import Mathlib

-- Commutativité, dans tout anneau commutatif
example (a b : ℝ) : a * b = b * a := mul_comm a b

-- Inégalité triangulaire pour la valeur absolue
example (x y : ℝ) : |x + y| ≤ |x| + |y| := abs_add_le x y

-- Un carré est positif ou nul
example (x : ℝ) : 0 ≤ x ^ 2 := sq_nonneg x

-- Il y a une infinité de nombres premiers
example (n : ℕ) : ∃ p, n ≤ p ∧ Nat.Prime p := Nat.exists_infinite_primes n

#check @abs_add_le`,
    mathlib: true,
    expect: 'ok',
  },
  mathlibTactics: {
    code: `import Mathlib

example : (2 : ℝ) ^ 10 = 1024 := by norm_num

example (x y : ℝ) : (x + y) ^ 2 = x ^ 2 + 2 * x * y + y ^ 2 := by ring

example (x y : ℝ) (h₁ : x < y) (h₂ : y < 3) : x < 3 := by linarith

example (x : ℝ) : 0 < x ^ 2 + 1 := by positivity

example (n : ℕ) (h : 2 ≤ n) : n ≠ 1 := by omega`,
    mathlib: true,
    expect: 'ok',
  },

  // ── Chapter 7 — exercises (statements, then solutions) ────────────────
  ex1: {
    code: `theorem ex1 (n : Nat) : n + 0 = n := by
  sorry`,
    expect: 'sorry',
  },
  ex1Sol: {
    code: `theorem ex1 (n : Nat) : n + 0 = n := by
  rfl`,
    expect: 'ok',
    goalLines: [2],
  },
  ex2: {
    code: `theorem ex2 (n : Nat) : 0 + n = n := by
  sorry`,
    expect: 'sorry',
  },
  ex2Sol: {
    code: `theorem ex2 (n : Nat) : 0 + n = n := by
  induction n with
  | zero =>
    rfl
  | succ k ih =>
    rw [Nat.add_succ, ih]`,
    expect: 'ok',
    goalLines: [2, 4, 6],
  },
  ex3: {
    code: `def double (n : Nat) : Nat := 2 * n

theorem ex3 (n : Nat) : double n = n + n := by
  sorry`,
    expect: 'sorry',
  },
  ex3Sol: {
    code: `def double (n : Nat) : Nat := 2 * n

theorem ex3 (n : Nat) : double n = n + n := by
  unfold double
  omega`,
    expect: 'ok',
    goalLines: [4, 5],
  },
  ex4: {
    code: `example (P Q : Prop) : P ∧ Q → Q ∧ P := by
  sorry`,
    expect: 'sorry',
  },
  ex4Sol: {
    code: `example (P Q : Prop) : P ∧ Q → Q ∧ P := by
  intro h
  obtain ⟨hp, hq⟩ := h
  exact ⟨hq, hp⟩`,
    expect: 'ok',
    goalLines: [2, 3, 4],
  },
  ex5: {
    code: `example : ∃ n : Nat, n * n = 49 := by
  sorry`,
    expect: 'sorry',
  },
  ex5Sol: {
    code: `example : ∃ n : Nat, n * n = 49 := by
  exact ⟨7, rfl⟩`,
    expect: 'ok',
  },
  ex6: {
    code: `def somme : List Nat → Nat
  | [] => 0
  | x :: xs => x + somme xs

theorem somme_append (l₁ l₂ : List Nat) :
    somme (l₁ ++ l₂) = somme l₁ + somme l₂ := by
  sorry`,
    expect: 'sorry',
  },
  ex6Sol: {
    code: `def somme : List Nat → Nat
  | [] => 0
  | x :: xs => x + somme xs

theorem somme_append (l₁ l₂ : List Nat) :
    somme (l₁ ++ l₂) = somme l₁ + somme l₂ := by
  induction l₁ with
  | nil =>
    simp [somme]
  | cons x xs ih =>
    simp [somme, ih]
    omega`,
    expect: 'ok',
    goalLines: [7, 9, 11, 12],
  },
  ex7: {
    code: `theorem longueur_map {α β : Type} (f : α → β) (l : List α) :
    (l.map f).length = l.length := by
  sorry`,
    expect: 'sorry',
  },
  ex7Sol: {
    code: `theorem longueur_map {α β : Type} (f : α → β) (l : List α) :
    (l.map f).length = l.length := by
  induction l with
  | nil =>
    rfl
  | cons x xs ih =>
    simp only [List.map, List.length]
    rw [ih]`,
    expect: 'ok',
    goalLines: [5, 7, 8],
  },
  ex8: {
    code: `example (a b c : Nat) (h₁ : a ≤ b) (h₂ : b < c) : a + 1 ≤ c := by
  sorry`,
    expect: 'sorry',
  },
  ex8Sol: {
    code: `example (a b c : Nat) (h₁ : a ≤ b) (h₂ : b < c) : a + 1 ≤ c := by
  calc a + 1 ≤ b + 1 := Nat.add_le_add_right h₁ 1
    _ ≤ c := h₂`,
    expect: 'ok',
  },
  ex9: {
    code: `def retourner {α : Type} : List α → List α
  | [] => []
  | x :: xs => retourner xs ++ [x]

theorem longueur_retourner {α : Type} (l : List α) :
    (retourner l).length = l.length := by
  sorry`,
    expect: 'sorry',
  },
  ex9Sol: {
    code: `def retourner {α : Type} : List α → List α
  | [] => []
  | x :: xs => retourner xs ++ [x]

theorem longueur_retourner {α : Type} (l : List α) :
    (retourner l).length = l.length := by
  induction l with
  | nil =>
    rfl
  | cons x xs ih =>
    have h : (retourner (x :: xs)).length = (retourner xs).length + 1 := by
      simp [retourner]
    rw [h, ih]
    rfl`,
    expect: 'ok',
    goalLines: [11, 13, 14],
  },
  ex10: {
    code: `import Mathlib

example (x : ℝ) (h : 1 ≤ x) : x ≤ x ^ 2 := by
  sorry`,
    mathlib: true,
    expect: 'sorry',
  },
  ex10Sol: {
    code: `import Mathlib

example (x : ℝ) (h : 1 ≤ x) : x ≤ x ^ 2 := by
  nlinarith [h]`,
    mathlib: true,
    expect: 'ok',
  },

  // ── Chapter 8 — going further ──────────────────────────────────────────
  recursionMatch: {
    code: {
      fr: `def fib : Nat → Nat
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

#eval chiffres 2026`,
      en: `def fib : Nat → Nat
  | 0 => 0
  | 1 => 1
  | n + 2 => fib n + fib (n + 1)

#eval (List.range 10).map fib

def estVide {α : Type} (l : List α) : Bool :=
  match l with
  | [] => true
  | _ :: _ => false

#eval estVide ([] : List Nat)

-- A recursion that is not structural: we say why it terminates
def chiffres (n : Nat) : Nat :=
  if n < 10 then 1 else 1 + chiffres (n / 10)
termination_by n
decreasing_by omega

#eval chiffres 2026`,
    },
    expect: 'ok',
  },
  doNotation: {
    code: {
      fr: `def sommeJusqua (n : Nat) : Nat := Id.run do
  let mut total := 0
  for i in [0:n+1] do
    total := total + i
  return total

#eval sommeJusqua 100

def main : IO Unit := do
  let nom := "Lean"
  IO.println s!"Bonjour, {nom} !"
  for i in [1, 2, 3] do
    IO.println s!"étape {i}"

#eval main`,
      en: `def sommeJusqua (n : Nat) : Nat := Id.run do
  let mut total := 0
  for i in [0:n+1] do
    total := total + i
  return total

#eval sommeJusqua 100

def main : IO Unit := do
  let nom := "Lean"
  IO.println s!"Hello, {nom}!"
  for i in [1, 2, 3] do
    IO.println s!"step {i}"

#eval main`,
    },
    expect: 'ok',
  },
  optionMonad: {
    code: {
      fr: `def diviser (a b : Nat) : Option Nat :=
  if b = 0 then none else some (a / b)

-- do enchaîne les calculs et s'arrête au premier « none »
def calcul (a b c : Nat) : Option Nat := do
  let x ← diviser a b
  let y ← diviser x c
  return x + y

#eval calcul 100 5 2
#eval calcul 100 0 2`,
      en: `def diviser (a b : Nat) : Option Nat :=
  if b = 0 then none else some (a / b)

-- do chains the computations and stops at the first "none"
def calcul (a b c : Nat) : Option Nat := do
  let x ← diviser a b
  let y ← diviser x c
  return x + y

#eval calcul 100 5 2
#eval calcul 100 0 2`,
    },
    expect: 'ok',
  },
  macros: {
    code: {
      fr: `-- Une nouvelle tactique : essaie rfl, puis simp, puis omega
macro "mon_auto" : tactic => \`(tactic| first | rfl | simp | omega)

example : 2 + 2 = 4 := by mon_auto
example (l : List Nat) : (l ++ []).length = l.length := by mon_auto
example (a b : Nat) (h : a < b) : a ≤ b := by mon_auto

-- Une notation
infixl:65 " +++ " => fun (a b : Nat) => a + b + 1
#eval 1 +++ 2`,
      en: `-- A new tactic: tries rfl, then simp, then omega
macro "mon_auto" : tactic => \`(tactic| first | rfl | simp | omega)

example : 2 + 2 = 4 := by mon_auto
example (l : List Nat) : (l ++ []).length = l.length := by mon_auto
example (a b : Nat) (h : a < b) : a ≤ b := by mon_auto

-- A notation
infixl:65 " +++ " => fun (a b : Nat) => a + b + 1
#eval 1 +++ 2`,
    },
    expect: 'ok',
  },
  aesopDecide: {
    code: `import Mathlib

example (P Q R : Prop) (hp : P) (hpq : P → Q) (hqr : Q → R) : R ∧ P := by
  aesop

example : 2 ^ 10 = 1024 := by decide

example : Nat.Prime 97 := by norm_num`,
    mathlib: true,
    expect: 'ok',
  },

  // ── Chapter 9 — common errors ──────────────────────────────────────────
  errTypeMismatch: {
    code: `def trois : Nat := "trois"`,
    expect: 'error',
  },
  errUnknown: {
    code: `def double (n : Nat) : Nat := 2 * n
#eval doubel 21`,
    expect: 'error',
  },
  errRfl: {
    code: `example (a b : Nat) : a + b = b + a := by
  rfl`,
    expect: 'error',
  },
  errUnsolved: {
    code: `example (P Q : Prop) (hp : P) (hq : Q) : P ∧ Q := by
  constructor
  exact hp`,
    expect: 'error',
  },
  errNoRepr: {
    code: `#eval fun (x : Nat) => x + 1`,
    expect: 'error',
  },
  errTermination: {
    code: `def boucle (n : Nat) : Nat := boucle (n + 1)`,
    expect: 'error',
  },
  errNoImport: {
    code: `#check Real.sqrt 2`,
    expect: 'error',
  },
  errAutoImplicit: {
    code: `example (x : ℝ) : x + 0 = x := by
  simp`,
    expect: 'error',
  },
  errLean3: {
    code: `theorem t (n : ℕ) : n + 0 = n :=
begin
  refl
end`,
    expect: 'error',
  },
  errSorry: {
    code: `theorem a_finir (n : Nat) : n * 1 = n := by
  sorry`,
    expect: 'sorry',
  },
  errNatSub: {
    code: {
      fr: `example : (3 : Nat) - 5 + 5 = 5 := rfl   -- 3 - 5 vaut 0 dans Nat
#eval (3 : Int) - 5 + 5`,
      en: `example : (3 : Nat) - 5 + 5 = 5 := rfl   -- 3 - 5 is 0 in Nat
#eval (3 : Int) - 5 + 5`,
    },
    expect: 'ok',
  },
};

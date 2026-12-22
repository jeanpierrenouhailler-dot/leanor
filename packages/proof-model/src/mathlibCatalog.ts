/**
 * Curated catalog of real Mathlib theorems, grouped by domain. Names and
 * statements are Lean-identifiers and must stay valid against the Mathlib
 * version pinned by the mathlib-demo project; each entry is verified with
 * `#check` when Mathlib is installed (diagnostics surface any drift honestly).
 */
export interface MathlibCatalogEntry {
  /** Real Mathlib declaration name. */
  id: string;
  /** Display statement, Lean syntax. */
  statement: string;
  /** Insertable Lean snippet (without import), executable in mathlib-demo. */
  example: string;
  description: { fr: string; en: string };
}

export interface MathlibCatalogDomain {
  id: string;
  label: { fr: string; en: string };
  entries: MathlibCatalogEntry[];
}

export const mathlibCatalog: MathlibCatalogDomain[] = [
  {
    id: 'algebra',
    label: { fr: 'Algèbre', en: 'Algebra' },
    entries: [
      {
        id: 'mul_comm',
        statement: '∀ {M : Type*} [CommMagma M] (a b : M), a * b = b * a',
        example: 'example : (3 : ℕ) * 5 = 5 * 3 := mul_comm 3 5',
        description: {
          fr: 'La multiplication est commutative : on peut échanger les deux facteurs.',
          en: 'Multiplication is commutative: the two factors can be swapped.',
        },
      },
      {
        id: 'mul_assoc',
        statement: '∀ {M : Type*} [Semigroup M] (a b c : M), a * b * c = a * (b * c)',
        example: 'example : (2 : ℕ) * 3 * 4 = 2 * (3 * 4) := mul_assoc 2 3 4',
        description: {
          fr: 'La multiplication est associative : les parenthèses ne changent pas le résultat.',
          en: 'Multiplication is associative: parentheses do not change the result.',
        },
      },
      {
        id: 'mul_add',
        statement:
          '∀ {R : Type*} [Mul R] [Add R] [LeftDistribClass R] (a b c : R), a * (b + c) = a * b + a * c',
        example: 'example : (7 : ℕ) * (3 + 4) = 7 * 3 + 7 * 4 := mul_add 7 3 4',
        description: {
          fr: 'Distributivité : multiplier une somme revient à multiplier chaque terme.',
          en: 'Distributivity: multiplying a sum is multiplying each term.',
        },
      },
      {
        id: 'pow_succ',
        statement: '∀ {M : Type*} [Monoid M] (a : M) (n : ℕ), a ^ (n + 1) = a ^ n * a',
        example: 'example : (2 : ℕ) ^ 3 = 2 ^ 2 * 2 := pow_succ 2 2',
        description: {
          fr: 'Une puissance se décompose : a^(n+1) = a^n × a. Base de tout calcul de puissances.',
          en: 'Powers decompose: a^(n+1) = a^n × a. The basis of every power computation.',
        },
      },
    ],
  },
  {
    id: 'arithmetic',
    label: { fr: 'Arithmétique', en: 'Number theory' },
    entries: [
      {
        id: 'Nat.Prime.dvd_mul',
        statement: '∀ {p : ℕ}, Nat.Prime p → (p ∣ m * n ↔ p ∣ m ∨ p ∣ n)',
        example:
          'example (h : (3 : ℕ) ∣ 6 * 7) : 3 ∣ 6 ∨ 3 ∣ 7 :=\n  (Nat.Prime.dvd_mul Nat.prime_three).mp h',
        description: {
          fr: "Lemme d'Euclide : si un nombre premier divise un produit, il divise l'un des facteurs.",
          en: "Euclid's lemma: if a prime divides a product, it divides one of the factors.",
        },
      },
      {
        id: 'Nat.gcd_comm',
        statement: '∀ (a b : ℕ), Nat.gcd a b = Nat.gcd b a',
        example: 'example : Nat.gcd 12 18 = Nat.gcd 18 12 := Nat.gcd_comm 12 18',
        description: {
          fr: "Le PGCD de a et b est aussi le PGCD de b et a — l'ordre n'a pas d'importance.",
          en: 'The GCD of a and b is the GCD of b and a — order does not matter.',
        },
      },
      {
        id: 'Nat.gcd_dvd_left',
        statement: '∀ (a b : ℕ), Nat.gcd a b ∣ a',
        example: 'example : Nat.gcd 12 18 ∣ 12 := Nat.gcd_dvd_left 12 18',
        description: {
          fr: 'Le PGCD divise chacun de ses arguments : définition même du « plus grand diviseur commun ».',
          en: 'The GCD divides each of its arguments — the very definition of "greatest common divisor".',
        },
      },
      {
        id: 'Nat.factorial_pos',
        statement: '∀ (n : ℕ), 0 < Nat.factorial n',
        example: 'example : 0 < Nat.factorial 5 := Nat.factorial_pos 5',
        description: {
          fr: 'Une factorielle (n! = 1 × 2 × … × n) est toujours strictement positive.',
          en: 'A factorial (n! = 1 × 2 × … × n) is always strictly positive.',
        },
      },
    ],
  },
  {
    id: 'analysis',
    label: { fr: 'Analyse réelle', en: 'Real analysis' },
    entries: [
      {
        id: 'abs_abs_sub_abs_le_abs_sub',
        statement:
          '∀ {G : Type*} [AddCommGroup G] [LinearOrder G] (a b : G), | |a| - |b| | ≤ |a - b|',
        example:
          'example (a b : ℤ) : abs (abs a - abs b) ≤ abs (a - b) :=\n  abs_abs_sub_abs_le_abs_sub a b',
        description: {
          fr: 'Inégalité triangulaire inversée : la différence des valeurs absolues est majorée par la valeur absolue de la différence.',
          en: 'Reverse triangle inequality: the difference of absolute values is bounded by the absolute value of the difference.',
        },
      },
      {
        id: 'Real.pi_pos',
        statement: '0 < Real.pi',
        example: 'example : (0 : ℝ) < Real.pi := Real.pi_pos',
        description: {
          fr: "Le nombre π est strictement positif — l'aire du disque unité vaut π, donc π > 0.",
          en: 'The number π is strictly positive — the unit disk has area π, hence π > 0.',
        },
      },
      {
        id: 'Real.exp_pos',
        statement: '∀ (x : ℝ), 0 < Real.exp x',
        example: 'example (x : ℝ) : 0 < Real.exp x := Real.exp_pos x',
        description: {
          fr: 'La fonction exponentielle est strictement positive : exp(x) > 0 pour tout réel x.',
          en: 'The exponential function is strictly positive: exp(x) > 0 for every real x.',
        },
      },
      {
        id: 'irrational_sqrt_two',
        statement: 'Irrational (Real.sqrt 2)',
        example: 'example : Irrational (Real.sqrt 2) := irrational_sqrt_two',
        description: {
          fr: "√2 est irrationnel : le célèbre résultat attribué à l'école de Pythagore.",
          en: '√2 is irrational: the celebrated result attributed to the school of Pythagoras.',
        },
      },
    ],
  },
  {
    id: 'topology',
    label: { fr: 'Topologie', en: 'Topology' },
    entries: [
      {
        id: 'IsOpen.inter',
        statement:
          '∀ {α : Type*} [TopologicalSpace α] {s t : Set α}, IsOpen s → IsOpen t → IsOpen (s ∩ t)',
        example:
          'example : IsOpen ((Set.Ioo 0 1) ∩ (Set.Ioo 0 2) : Set ℝ) :=\n  IsOpen.inter isOpen_Ioo isOpen_Ioo',
        description: {
          fr: "L'intersection de deux ensembles ouverts est un ensemble ouvert.",
          en: 'The intersection of two open sets is an open set.',
        },
      },
      {
        id: 'Continuous.comp',
        statement:
          '∀ {α β γ : Type*} [TopologicalSpace α] [TopologicalSpace β] [TopologicalSpace γ]\n  {g : β → γ} {f : α → β}, Continuous g → Continuous f → Continuous (g ∘ f)',
        example: 'example : Continuous (fun x : ℝ => Real.exp (x + 1)) := by\n  continuity',
        description: {
          fr: "La composée de deux fonctions continues est continue — pilier de l'analyse topologique.",
          en: 'The composition of continuous functions is continuous — a pillar of topological analysis.',
        },
      },
    ],
  },
  {
    id: 'logic',
    label: { fr: 'Logique & Ensembles', en: 'Logic & sets' },
    entries: [
      {
        id: 'Classical.em',
        statement: '∀ (p : Prop), p ∨ ¬p',
        example: 'example (p : Prop) : p ∨ ¬p := Classical.em p',
        description: {
          fr: 'Tertium non datur : toute proposition est vraie ou fausse (axiome du choix logique).',
          en: 'Tertium non datur: every proposition is true or false (the logical choice axiom).',
        },
      },
      {
        id: 'Set.inter_comm',
        statement: '∀ {α : Type*} (a b : Set α), a ∩ b = b ∩ a',
        example: 'example (s t : Set ℕ) : s ∩ t = t ∩ s := Set.inter_comm s t',
        description: {
          fr: "L'intersection d'ensembles est commutative : x appartient à s ∩ t s'il appartient aux deux.",
          en: 'Set intersection is commutative: x belongs to s ∩ t exactly when it belongs to both.',
        },
      },
    ],
  },
  {
    id: 'famous',
    label: { fr: 'Résultats célèbres', en: 'Famous results' },
    entries: [
      {
        id: 'Nat.exists_infinite_primes',
        statement: '∀ (n : ℕ), ∃ p, n ≤ p ∧ Nat.Prime p',
        example: 'example (n : ℕ) : ∃ p, n ≤ p ∧ Nat.Prime p := Nat.exists_infinite_primes n',
        description: {
          fr: "Théorème d'Euclide : il existe une infinité de nombres premiers.",
          en: "Euclid's theorem: there are infinitely many prime numbers.",
        },
      },
      {
        id: 'Nat.even_or_odd',
        statement: '∀ (n : ℕ), Even n ∨ Odd n',
        example: 'example (n : ℕ) : Even n ∨ Odd n := Nat.even_or_odd n',
        description: {
          fr: 'Tout entier naturel est pair ou impair — dichotomie fondamentale.',
          en: 'Every natural number is even or odd — the fundamental dichotomy.',
        },
      },
    ],
  },
];

/** Path, inside the mathlib-demo project, of the ready-to-use catalog file. */
export const MATHLIB_CATALOG_FILE = 'MathlibDemo/Catalogue.lean';

/** Lean name of the theorem that illustrates a catalog entry. */
export function catalogTheoremName(entry: MathlibCatalogEntry): string {
  return `exemple_${entry.id.replace(/\./g, '_')}`;
}

/**
 * Builds the Lean file that gathers every catalog entry. Each `example` of the
 * catalog becomes a named theorem so that the workbench, the proof timeline and
 * the validation explorer can select it; Lean 4 alone decides whether it holds.
 */
export function buildMathlibCatalogFile(catalog: MathlibCatalogDomain[] = mathlibCatalog): string {
  const out: string[] = [
    'import Mathlib',
    '',
    '/-!',
    '# Catalogue Mathlib — exemples prêts à l’emploi / ready-to-use examples',
    '',
    'FR : les théorèmes de la page « Bibliothèque », rassemblés dans un seul fichier.',
    'Chaque `#check` affiche l’énoncé exact donné par Mathlib ; chaque théorème',
    '`exemple_…` est une utilisation concrète, vérifiée par Lean 4.',
    'Ce fichier vous appartient : modifiez-le librement.',
    '',
    'EN: the theorems of the "Library" page, gathered in one file.',
    'Each `#check` shows the exact statement given by Mathlib;',
    'each `exemple_…` theorem is a concrete use, checked by Lean 4.',
    'This file is yours: edit it freely.',
    '-/',
    '',
    'namespace MathlibDemo.Catalogue',
  ];
  for (const domain of catalog) {
    out.push('', `/-! ## ${domain.label.fr} / ${domain.label.en} -/`);
    for (const entry of domain.entries) {
      const theorem = entry.example.replace(/^example\b/, `theorem ${catalogTheoremName(entry)}`);
      out.push(
        '',
        `-- ${entry.id}`,
        `-- FR : ${entry.description.fr}`,
        `-- EN: ${entry.description.en}`,
        `#check @${entry.id}`,
        theorem,
      );
    }
  }
  out.push('', 'end MathlibDemo.Catalogue', '');
  return out.join('\n');
}

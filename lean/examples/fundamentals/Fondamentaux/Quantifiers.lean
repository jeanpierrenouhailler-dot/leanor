-- Les Fondamentaux de Lean — exemple « quantifiers ».
-- Généré par `npm run tutorial:export` depuis packages/i18n/src/learnExamples.ts.
-- ∀ : une fonction qui, pour chaque n, donne une preuve
example : ∀ n : Nat, n + 0 = n := fun n => Nat.add_zero n

-- ∃ : un témoin, puis la preuve qu'il convient
example : ∃ n : Nat, n + n = 6 := ⟨3, rfl⟩

-- Les deux ensemble
example : ∀ n : Nat, ∃ m : Nat, m > n := fun n => ⟨n + 1, Nat.lt_succ_self n⟩

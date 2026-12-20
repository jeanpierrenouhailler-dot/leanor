/**
 * Lean program run with `lean --run` on a copy of the analysed text. It reads
 * from Lean's environment what the language server does not report: the constants
 * a declaration uses and its transitive axioms.
 *
 * Kept as a string so that the desktop bundle needs no extra resource, and
 * interpreted so that nothing has to be compiled per Lean version. It relies on
 * Lean's internal API: `whenDefined%` and `firstOf%` bridge the differences
 * between versions, and a version it does not support fails to compile, hence
 * yields no result.
 *
 * Modes, given by the first argument:
 * - `declaration` text result line character name: errors per stage, constants,
 *   axioms and kernel verdict of one declaration, located by the 0-based line and
 *   UTF-16 character of its name;
 * - `file` text result request: relations between the declarations of the text and
 *   kernel verdict of each one;
 * - `imports` request result: imports of the project's files. Only their headers
 *   are parsed: nothing is elaborated.
 * `request` is a JSON file listing the project's files: `{files: [{path, text?}]}`.
 */
export const DEPENDENCY_PROBE_SOURCE = String.raw`import Lean
import Lean.Replay
open Lean Elab

/-- Uses the first term when the constant exists in this Lean version. -/
syntax "whenDefined% " ident term:max term:max : term
elab_rules : term <= expected
  | ${'`'}(whenDefined% $id $a $b) => do
    if (← getEnv).contains id.getId then Term.elabTerm a expected else Term.elabTerm b expected

/-- Uses the first term this Lean version accepts. -/
syntax "firstOf% " term:max+ : term
elab_rules : term <= expected
  | ${'`'}(firstOf% $terms*) => do
    let saved ← saveState
    for candidate in terms do
      try
        let e ← Term.withoutErrToSorry do
          let e ← Term.elabTermEnsuringType candidate expected
          Term.synthesizeSyntheticMVarsNoPostponing
          instantiateMVars e
        return e
      catch _ => restoreState saved
    throwError "no alternative fits this Lean version"

def kindOfInfo : ConstantInfo → String
  | .thmInfo _ => "theorem" | .defnInfo _ => "def" | .axiomInfo _ => "axiom"
  | .inductInfo _ => "inductive" | .ctorInfo _ => "constructor" | .recInfo _ => "recursor"
  | .opaqueInfo _ => "opaque" | .quotInfo _ => "quotient"

/-- The module system exports theorems without their proof, as if they were axioms. -/
def isExportedTheorem (env : Environment) (n : Name) : Bool :=
  whenDefined% Lean.getOriginalConstKind?
    (match getOriginalConstKind? env n with | some .thm => true | _ => false)
    (env.contains n && false)

def kindOf (env : Environment) (n : Name) : String :=
  if isExportedTheorem env n then "theorem"
  else match env.find? n with | some c => kindOfInfo c | none => "unknown"

def valueOf : ConstantInfo → Option Expr
  | .thmInfo v => some v.value | .defnInfo v => some v.value | .opaqueInfo v => some v.value
  | _ => none

def display (n : Name) : String := toString ((privateToUserName? n).getD n)

def isImported (env : Environment) (n : Name) : Bool := (env.getModuleIdxFor? n).isSome

/-- Constants of a term. The ones Lean generated for the proof in this file
(auto._proof_1, match_1…) are replaced by what they use themselves, except those
to keep. -/
partial def usedBy (root : Name) (e : Expr) (kept : NameSet := {}) : CoreM NameSet := do
  let env ← getEnv
  let mut todo := e.getUsedConstants.toList
  let mut seen : NameSet := ({} : NameSet).insert root
  let mut out : NameSet := {}
  while !todo.isEmpty do
    let n := todo.head!
    todo := todo.tail!
    if seen.contains n then continue
    seen := seen.insert n
    let generated := !isImported env n && !kept.contains n && (← findDeclarationRanges? n).isNone
    match generated, (env.find? n).bind valueOf with
    | true, some v => todo := v.getUsedConstants.toList ++ todo
    | _, _ => out := out.insert n
  return out

def position (r : DeclarationRange) : Json :=
  Json.mkObj [("line", toJson (r.pos.line - 1)), ("character", toJson r.charUtf16),
    ("endLine", toJson (r.endPos.line - 1)), ("endCharacter", toJson r.endCharUtf16)]

/-! ## Kernel

Lean's server does not report the kernel's answer, and a declaration can be added
without it (debug.skipKernelTC). The constants of the file are therefore given
again to the kernel, on top of the imported modules, with Lean.Replay. -/

abbrev KEnv : Type := firstOf% Lean.Kernel.Environment Lean.Environment
abbrev KError : Type := firstOf% Lean.Kernel.Exception Lean.KernelException

def kernelEnv : Environment → KEnv := firstOf% (fun env => env.toKernelEnv) (fun env => env)

def replayOn : Std.HashMap Name ConstantInfo → KEnv → IO KEnv := firstOf%
  (fun new env => Lean.Kernel.Environment.replay new env)
  (fun new env => Lean.Environment.replay new env)
  (fun _ _ => throw (IO.userError "unsupported"))

def addChecked (env : Environment) (decl : Declaration) : Except KError Environment := firstOf%
  (env.addDeclCore 0 0 decl none) (env.addDeclCore 0 decl none) (Except.ok env)

/-- False for limits and for code that is not compiled in this run: no verdict. -/
def isTypingError (e : KError) : Bool := firstOf%
  (match e with
    | .deterministicTimeout | .excessiveMemory | .deepRecursion | .interrupted | .other _ => false
    | _ => true)
  false

def textOf (data : MessageData) : IO String := return (← data.toString).take 2000 |> toString

def errorText (e : KError) : IO String := firstOf% (textOf (e.toMessageData {})) (return "")

inductive Verdict where
  | accepted | unknown
  | refused (constant : Name) (text : String)

structure KernelState where
  env : KEnv
  verdicts : NameMap Verdict := {}

/-- Inductive types, constructors and recursors enter the kernel as one block. -/
def blockOf (env : Environment) (n : Name) : Name :=
  let first := fun t => match env.find? t with | some (.inductInfo v) => v.all.headD t | _ => t
  match env.find? n with
  | some (.ctorInfo v) => first v.induct
  | some (.recInfo v) => first (v.all.headD n)
  | _ => first n

def membersOf (env : Environment) (block : Name) : List ConstantInfo :=
  let names := match env.find? block with
    | some (.inductInfo v) => v.all.foldl (init := []) fun acc t => match env.find? t with
      | some (.inductInfo i) => t :: i.ctors ++ acc
      | _ => t :: acc
    | _ => [block]
  names.filterMap env.find?

/-- A refusal while replaying may only mean that compiled code is missing
(native_decide): it counts when the kernel also refuses a copy of the constant in
the complete environment. -/
def confirmRefusal (env : Environment) (info : ConstantInfo) : IO Verdict := do
  let copy := info.name ++ ${'`'}lvlCopy
  let decl? : Option Declaration := match info with
    | .thmInfo v => some (.thmDecl { v with name := copy, all := [copy] })
    | .defnInfo v => some (.defnDecl { v with name := copy, all := [copy] })
    | .opaqueInfo v => some (.opaqueDecl { v with name := copy, all := [copy] })
    | _ => none
  let some decl := decl? | return .unknown
  match addChecked env decl with
  | .ok _ => return .unknown
  | .error e =>
    unless isTypingError e do return .unknown
    let text ← errorText e
    return .refused info.name (text.replace (toString copy) (toString info.name))

/-- Verdict on a constant of the file and all those it relies on in the file. Each
one is checked once per run. -/
def kernelVerdict (env : Environment) (state : IO.Ref KernelState) (n : Name) : IO Verdict := do
  let root := blockOf env n
  let mut todo := #[root]
  let mut opened : NameSet := {}
  while !todo.isEmpty do
    let block := todo.back!
    let known := (← state.get).verdicts
    if known.contains block then
      todo := todo.pop
      continue
    let members := membersOf env block
    let mut used : NameSet := {}
    for info in members do
      for u in info.getUsedConstantsAsSet.toList do
        if !isImported env u && env.contains u && blockOf env u != block then
          used := used.insert (blockOf env u)
    let missing := used.toList.filter (!known.contains ·)
    if !missing.isEmpty && !opened.contains block then
      opened := opened.insert block
      todo := todo ++ missing.toArray
      continue
    todo := todo.pop
    let inherited := used.toList.filterMap known.find?
    let verdict ← if let some refusal := inherited.find? (· matches .refused ..) then pure refusal
      else if !missing.isEmpty || inherited.any (· matches .unknown) || members.isEmpty
          || members.any (fun info => info.isUnsafe || info.isPartial) then pure .unknown
      else try
        let new := members.foldl (init := ({} : Std.HashMap Name ConstantInfo)) fun acc info =>
          acc.insert info.name info
        let next ← replayOn new (← state.get).env
        state.modify ({ · with env := next })
        pure Verdict.accepted
      catch _ => match members with
        | [info] => confirmRefusal env info
        | _ => pure .unknown
    state.modify fun s => { s with verdicts := s.verdicts.insert block verdict }
  return ((← state.get).verdicts.find? root).getD .unknown

def verdictJson : Verdict → Json
  | .accepted => Json.mkObj [("verdict", "accepted")]
  | .unknown => Json.mkObj [("verdict", "unknown")]
  | .refused constant text => Json.mkObj [("verdict", "refused"),
      ("constant", toJson (display constant)), ("text", toJson text)]

/-! ## Elaboration, one command at a time -/

structure CommandErrors where
  start : Nat
  stop : Nat
  /-- Errors of the parser on the command itself. -/
  parse : List Message
  /-- Errors raised while elaborating it. -/
  elaboration : List Message

structure Elaborated where
  /-- Environment of the imports alone. -/
  base : Environment
  env : Environment
  fileMap : FileMap
  errorLines : List Nat
  commands : Array CommandErrors

def errorsOf (log : MessageLog) : List Message := log.toList.filter (·.severity matches .error)

/-- What Lean's own command line does, keeping apart what it merges: the messages
of the parser and those of the elaborator. -/
partial def elaborateText (text : String) : IO Elaborated := do
  let ctx := Parser.mkInputContext text "<input>"
  let (header, parserState, messages) ← Parser.parseHeader ctx
  let (base, messages) ← processHeader header {} messages ctx
  let mut errorLines := errorsOf messages |>.map (·.pos.line - 1)
  let mut commands := #[]
  let mut state := { Command.mkState base {} {} with infoState.enabled := true }
  let mut parser := parserState
  let mut finished := false
  while !finished do
    let scope := state.scopes.head!
    let module : Parser.ParserModuleContext := {
      env := state.env, options := scope.opts
      currNamespace := scope.currNamespace, openDecls := scope.openDecls }
    let (stx, next, parsed) := Parser.parseCommand ctx module parser {}
    let frontend : Frontend.State := {
      commandState := { state with messages := {}, infoState.trees := {} }
      parserState := next, cmdPos := parser.pos }
    let (_, frontend) ← ((Frontend.elabCommandAtFrontend stx).run { inputCtx := ctx }).run frontend
    state := frontend.commandState
    parser := next
    finished := Parser.isTerminalCommand stx
    let raised := errorsOf state.messages
    errorLines := (errorsOf parsed ++ raised).map (·.pos.line - 1) ++ errorLines
    if let (some start, some stop) := (stx.getPos?, stx.getTailPos?) then
      -- Tokens skipped before the command belong to what precedes it.
      let first := ctx.fileMap.toPosition start
      let own := (errorsOf parsed).filter fun m =>
        first.line < m.pos.line || (first.line == m.pos.line && first.column <= m.pos.column)
      commands := commands.push ⟨start.byteIdx, stop.byteIdx, own, raised⟩
  return { base, env := state.env, fileMap := ctx.fileMap, errorLines, commands }

/-- Only recent versions mark the errors about unknown names. -/
def marksUnknownNames : Bool := whenDefined% Lean.unknownIdentifierMessageTag true false
def isUnknownName (m : Message) : Bool := whenDefined% Lean.unknownIdentifierMessageTag
  (m.data.hasTag (· == Lean.unknownIdentifierMessageTag)) (m.data.hasTag fun _ => false)

def messageJson (fileMap : FileMap) (m : Message) : IO Json := do
  let pos := fileMap.leanPosToLspPos m.pos
  return Json.mkObj [("line", toJson pos.line), ("character", toJson pos.character),
    ("text", toJson (← textOf m.data)), ("unknownName", toJson (isUnknownName m))]

/-- Errors of the command holding the declaration. -/
def commandReport (text : Elaborated) (line character : Nat) : IO Json := do
  let target := (text.fileMap.lspPosToUtf8Pos { line, character }).byteIdx
  let some command := text.commands.find? (fun c => c.start <= target && target < c.stop)
    | return Json.null
  return Json.mkObj [("marksUnknownNames", toJson marksUnknownNames),
    ("parse", Json.arr (← command.parse.take 20 |>.toArray.mapM (messageJson text.fileMap))),
    ("elaboration", Json.arr (← command.elaboration.take 20 |>.toArray.mapM (messageJson text.fileMap)))]

def maxDependencies : Nat := 500
def sorryBudgetMs : Nat := 10000

def signatureOf (n : Name) : CoreM (Option String) := do
  try
    let f ← Meta.MetaM.run' (PrettyPrinter.ppSignature n)
    return some ((f.fmt.pretty 100).take 1500 |> toString)
  catch _ => return none

def findTarget (env : Environment) (line character : Nat) (name : String) : CoreM (Option Name) := do
  let mut best : Option Name := none
  for (n, _) in env.constants.map₂.toList do
    if let some r ← findDeclarationRanges? n then
      if r.selectionRange.pos.line == line + 1 && r.selectionRange.charUtf16 == character then
        if display n == name then return some n
        if best.all (fun b => (toString n).length < (toString b).length) then best := some n
  return best

def report (text : Elaborated) (line character : Nat) (name : String) : CoreM Json := do
  let env ← getEnv
  let some target ← findTarget env line character name | return Json.null
  let some info := env.find? target | return Json.null
  let state ← IO.mkRef { env := kernelEnv text.base : KernelState }
  let kernel ← kernelVerdict env state target
  let refused := (← state.get).verdicts.toList.foldl (init := ({} : NameSet)) fun acc (n, verdict) =>
    if verdict matches .refused .. then acc.insert n else acc
  let statement ← usedBy target info.type refused
  let proof ← match valueOf info with | some v => usedBy target v refused | none => pure {}
  let axioms ← collectAxioms target
  let all := (proof.toList.foldl (·.insert ·) statement).toList
  let shown := all.take maxDependencies
  let started ← IO.monoMsNow
  let mut deps := #[]
  for n in shown do
    -- What the target uses is free of "sorry" when the target is.
    let usesSorry ← if !axioms.contains ${'``'}sorryAx then pure (some false)
      else if (← IO.monoMsNow) - started > sorryBudgetMs then pure none
      else pure (some ((← collectAxioms n).contains ${'``'}sorryAx))
    let module := (env.getModuleIdxFor? n).map fun i => toString env.header.moduleNames[i.toNat]!
    let range ← if isImported env n then pure none else findDeclarationRanges? n
    deps := deps.push (Json.mkObj [("name", toJson (display n)), ("kind", toJson (kindOf env n)),
      ("module", toJson module), ("inStatement", toJson (statement.contains n)),
      ("inProof", toJson (proof.contains n)), ("usesSorry", toJson usesSorry),
      ("refused", toJson (refused.contains (blockOf env n))),
      ("range", match range with | some r => position r.range | none => Json.null),
      ("signature", toJson (← signatureOf n))])
  return Json.mkObj [("name", toJson (display target)), ("kind", toJson (kindOf env target)),
    ("hasValue", toJson (valueOf info).isSome), ("axioms", toJson (axioms.toList.map display)),
    ("incompleteStatement", toJson (statement.contains ${'``'}sorryAx)),
    ("incompleteProof", toJson (proof.contains ${'``'}sorryAx)), ("kernel", verdictJson kernel),
    ("dependencyCount", toJson all.length), ("dependencies", Json.arr deps)]

/-- Files of the project, identified by their real path. -/
structure ProjectFiles where
  sources : System.SearchPath
  texts : Array (String × Option String)
  byPath : Std.HashMap String Nat

def realPathOf (p : System.FilePath) : IO (Option String) := do
  try return some (← IO.FS.realPath p).toString catch _ => return none

def readRequest (request : String) : IO ProjectFiles := do
  let json ← IO.ofExcept (Json.parse (← IO.FS.readFile request))
  let files ← IO.ofExcept (json.getObjVal? "files" >>= Json.getArr?)
  let mut texts := #[]
  let mut byPath : Std.HashMap String Nat := {}
  for file in files do
    let path ← IO.ofExcept (file.getObjVal? "path" >>= Json.getStr?)
    if let some real ← realPathOf path then byPath := byPath.insert real texts.size
    texts := texts.push (path, (file.getObjVal? "text" >>= Json.getStr?).toOption)
  -- Set by Lake. Without it, modules are looked up from the project's root.
  let sources ← match ← IO.getEnv "LEAN_SRC_PATH" with
    | some p => pure (System.SearchPath.parse p)
    | none => pure [← IO.currentDir]
  return { sources, texts, byPath }

/-- Project file holding the source of a module, found the way Lean finds it. -/
def ProjectFiles.fileOf (files : ProjectFiles) (module : Name) : IO (Option Nat) := do
  let some path ← Lean.SearchPath.findModuleWithExt files.sources "lean" module | return none
  let some real ← realPathOf path | return none
  return files.byPath[real]?

def importsMode (request output : String) : IO Unit := do
  let files ← readRequest request
  let compiled ← searchPathRef.get
  let mut out := #[]
  for (path, text?) in files.texts do
    try
      let text ← match text? with | some t => pure t | none => IO.FS.readFile path
      let (imports, _, messages) ← parseImports text path
      let mut seen : NameSet := {}
      let mut found := #[]
      for i in imports do
        -- "Init" is imported by every file unless it says otherwise.
        if seen.contains i.module || i.module == ${'`'}Init then continue
        seen := seen.insert i.module
        let file ← files.fileOf i.module
        let exists? ← if file.isSome then pure true
          else if (← Lean.SearchPath.findModuleWithExt files.sources "lean" i.module).isSome then pure true
          else pure (← Lean.SearchPath.findModuleWithExt compiled "olean" i.module).isSome
        found := found.push (Json.mkObj [("module", toJson (toString i.module)),
          ("file", toJson file), ("found", toJson exists?)])
      let failed := messages.toList.any (·.severity matches .error)
      out := out.push (Json.mkObj [("readable", toJson true), ("headerError", toJson failed),
        ("imports", Json.arr found)])
    catch _ =>
      out := out.push (Json.mkObj [("readable", toJson false), ("headerError", toJson false),
        ("imports", Json.arr #[])])
  IO.FS.writeFile output (Json.mkObj [("lean", toJson Lean.versionString),
    ("files", Json.arr out)]).compress

def axiomBudgetMs : Nat := 20000

def kernelBudgetMs : Nat := 20000

/-- Axioms of a constant, or null once the time allowed for the file is over. -/
def axiomsWithin (started : Nat) (n : Name) : CoreM (Option (Array Name)) := do
  if (← IO.monoMsNow) - started > axiomBudgetMs then return none
  return some (← collectAxioms n)

/-- Located constants of the file, with the constants of the project they use. -/
def reportFile (files : ProjectFiles) (text : Elaborated) : CoreM (List (String × Json)) := do
  let env ← getEnv
  let mut own := #[]
  for (n, info) in env.constants.map₂.toList do
    if let some r ← findDeclarationRanges? n then own := own.push (n, info, r)
  let sorted := own.qsort fun (n, _, r) (m, _, q) =>
    let (r, q) := (r.selectionRange, q.selectionRange)
    if r.pos.line != q.pos.line then r.pos.line < q.pos.line
    else if r.charUtf16 != q.charUtf16 then r.charUtf16 < q.charUtf16
    else (toString n).length < (toString m).length
  let mut ids : NameMap Nat := {}
  for (n, _, _) in sorted do ids := ids.insert n ids.size
  let started ← IO.monoMsNow
  let mut modules : NameMap (Option Nat) := {}
  let mut imported : Array (Name × Name × Nat) := #[]
  let mut importedIds : NameMap Nat := {}
  let mut constants := #[]
  let mut anySorry := false
  let state ← IO.mkRef { env := kernelEnv text.base : KernelState }
  let mut kernelMs := 0
  for (n, info, r) in sorted do
    let mut lists := #[]
    for term? in [some info.type, valueOf info] do
      let used ← match term? with | some e => usedBy n e | none => pure {}
      let mut localIds : Array Nat := #[]
      let mut otherIds : Array Nat := #[]
      for u in used.toList do
        if let some i := ids.find? u then localIds := localIds.push i
        else if let some i := importedIds.find? u then otherIds := otherIds.push i
        else if let some idx := env.getModuleIdxFor? u then
          let module := env.header.moduleNames[idx.toNat]!
          let file ← match modules.find? module with
            | some known => pure known
            | none => files.fileOf module
          modules := modules.insert module file
          if let some file := file then
            otherIds := otherIds.push imported.size
            importedIds := importedIds.insert u imported.size
            imported := imported.push (u, module, file)
      lists := lists.push (Json.mkObj [("local", toJson localIds), ("imported", toJson otherIds)])
    let axioms ← axiomsWithin started n
    if axioms.all (·.contains ${'``'}sorryAx) then anySorry := true
    let began ← IO.monoMsNow
    let kernel ← if kernelMs > kernelBudgetMs then pure .unknown else kernelVerdict env state n
    kernelMs := kernelMs + ((← IO.monoMsNow) - began)
    constants := constants.push (Json.mkObj [("name", toJson (display n)),
      ("kind", toJson (kindOf env n)), ("range", position r.range),
      ("nameRange", position r.selectionRange), ("statement", lists[0]!), ("proof", lists[1]!),
      ("axioms", match axioms with | some a => toJson (a.map display) | none => Json.null),
      ("kernel", verdictJson kernel)])
  let mut others := #[]
  for (n, module, file) in imported do
    -- What the file uses is free of "sorry" when the file is.
    let usesSorry ← if anySorry
      then pure ((← axiomsWithin started n).map (·.contains ${'``'}sorryAx))
      else pure (some false)
    others := others.push (Json.mkObj [("name", toJson (display n)),
      ("module", toJson (toString module)), ("file", toJson file), ("usesSorry", toJson usesSorry)])
  return [("constants", Json.arr constants), ("imported", Json.arr others)]

/-- Elaborates the text, then writes what the given action reads in the result. -/
unsafe def elaborate (input output : String)
    (action : Elaborated → CoreM (List (String × Json))) : IO Unit := do
  enableInitializersExecution
  let text ← elaborateText (← IO.FS.readFile input)
  let coreCtx : Core.Context :=
    { fileName := "<input>", fileMap := text.fileMap, maxHeartbeats := 0 }
  let (fields, _) ← (action text).toIO coreCtx { env := text.env }
  IO.FS.writeFile output (Json.mkObj ([("lean", toJson Lean.versionString),
    ("errorLines", toJson text.errorLines)] ++ fields)).compress

unsafe def main (args : List String) : IO UInt32 := do
  initSearchPath (← findSysroot)
  match args with
  | ["declaration", input, output, line, character, name] =>
    elaborate input output fun text => do
      return [("target", ← report text line.toNat! character.toNat! name),
        ("command", ← commandReport text line.toNat! character.toNat!)]
  | ["file", input, output, request] =>
    let files ← readRequest request
    elaborate input output (reportFile files)
  | ["imports", request, output] => importsMode request output
  | _ => return 2
  return 0
`;

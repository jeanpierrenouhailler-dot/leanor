import { sliceDocumentRange } from './buildValidationFlow';
import {
  SORRY_AXIOM,
  STANDARD_AXIOMS,
  analysisLimitations,
  kernelMayBeBypassed,
} from './attachDependencies';
import type { AnalysisEnvironment, KernelScope } from './analysisEnvironment';
import type { KernelObservation } from './validationStages';
import type { Diagnostic, DocumentDeclaration, DocumentPosition, DocumentRange } from './types';
import {
  isSorryWarning,
  type CoverageEntry,
  type DependencyEdge,
  type FlowElementBase,
  type FlowGraph,
  type FlowLimitation,
  type FlowNode,
  type FlowNodeBase,
  type FlowRule,
  type FlowSource,
  type ImportEdge,
  type LeanConstantKind,
} from './validationFlow';

/** What a node of a project or file map leads to. */
export interface GraphTarget {
  relativePath: string;
  declaration?: { name: string; occurrence: number };
}

/**
 * The two levels above the map of one declaration:
 * - `project`: Lean files and their imports;
 * - `file`: declarations of one file and the ones they use.
 */
export interface ProjectGraph extends FlowGraph {
  schemaVersion: 1;
  scope: 'project' | 'file';
  /** Null for the project. */
  relativePath: string | null;
  /** Null for the project, whose files each have their own version. */
  documentVersion: number | null;
  targets: Record<string, GraphTarget>;
  leanVersion: string;
  capturedAt: string;
}

export interface ObservedImport {
  module: string;
  /** Project file holding the module, as located by Lean. */
  relativePath: string | null;
  /** False when neither a source nor a compiled file exists for this module. */
  found: boolean;
}

export interface ObservedHeader {
  relativePath: string;
  readable: boolean;
  headerError: boolean;
  imports: ObservedImport[];
}

export interface ProjectObservation {
  leanVersion: string;
  capturedAt: string;
  files: ObservedHeader[];
}

/** Indexes into the constants of the file and into the imported ones. */
export interface ObservedUses {
  local: number[];
  imported: number[];
}

export interface FileObservation {
  leanVersion: string;
  capturedAt: string;
  constants: Array<{
    name: string;
    kind: LeanConstantKind;
    /** Start of its name. */
    position: DocumentPosition;
    range: DocumentRange;
    statement: ObservedUses;
    proof: ObservedUses;
    /** Null when it was not determined in time. */
    axioms: string[] | null;
    kernel: KernelObservation;
    /**
     * Other constants of the same command (a mutual block) that its source names
     * but its compiled term does not: Lean's elaborator resolved them there.
     */
    sourceCalls?: number[];
  }>;
  /** Constants used from other files of the project. */
  imported: Array<{
    name: string;
    module: string;
    relativePath: string;
    usesSorry: boolean | null;
  }>;
  /** Constants of the file with no place in it that the kernel refuses. */
  hiddenRefusals?: Array<{ constant: string; text: string }>;
  kernelScope?: KernelScope | null;
  environment?: AnalysisEnvironment;
}

type Status = Pick<FlowElementBase, 'status' | 'statusReason'>;
type Origin = { direct: boolean; rule: FlowRule; sources: FlowSource[] };

const GROUPING: Status = { status: 'not-applicable', statusReason: 'grouping' };
const MAX_FILES = 500;
const MAX_DECLARATIONS = 400;

const elementFactory =
  (documentVersion: number, capturedAt: string) =>
  (id: string, label: string, status: Status, origin: Origin): FlowElementBase => ({
    id,
    label,
    status: status.status,
    statusReason: status.statusReason,
    provenance: {
      category: origin.direct ? 'lean-direct' : 'lean-computed',
      origin: origin.direct ? 'lean-cli' : 'app-derived',
      sources: origin.sources,
      rule: origin.rule,
    },
    confidence: origin.direct ? 'formal-lean' : 'high',
    documentVersion,
    capturedAt,
  });

const nodeBase = (base: FlowElementBase, filePath: string | null = null): FlowNodeBase => ({
  ...base,
  filePath,
  range: null,
  code: null,
  diagnosticIds: [],
});

/** Map of the files of a project. Says nothing about their content. Pure. */
export function buildProjectGraph(observation: ProjectObservation): ProjectGraph {
  const element = elementFactory(0, observation.capturedAt);
  const nodes: FlowNode[] = [];
  const edges: ImportEdge[] = [];
  const targets: Record<string, GraphTarget> = {};
  const fileId = (relativePath: string) => `file:${relativePath}`;
  const files = observation.files.slice(0, MAX_FILES);
  const shown = new Set(files.map((file) => file.relativePath));

  for (const file of files) {
    const id = fileId(file.relativePath);
    const status: Status = !file.readable
      ? { status: 'unverified', statusReason: 'file-unreadable' }
      : file.headerError
        ? { status: 'error', statusReason: 'header-error' }
        : file.imports.some((item) => !item.found)
          ? { status: 'warning', statusReason: 'imports-missing-module' }
          : { status: 'unverified', statusReason: 'file-not-checked' };
    nodes.push({
      ...nodeBase(
        element(id, file.relativePath, status, {
          direct: false,
          rule: 'file-in-project',
          sources: file.readable ? ['projectFiles', 'fileHeader'] : ['projectFiles'],
        }),
        file.relativePath,
      ),
      kind: 'file',
    });
    targets[id] = { relativePath: file.relativePath };
  }

  const outside = new Map<string, FlowNode>();
  const outsideNode = (item: ObservedImport): string => {
    const name = item.found ? item.module.split('.')[0]! : item.module;
    const id = item.found ? `library:${name}` : `missing:${name}`;
    if (!outside.has(id)) {
      outside.set(
        id,
        item.found
          ? {
              ...nodeBase(
                element(id, name, GROUPING, {
                  direct: false,
                  rule: 'imports-grouped',
                  sources: ['fileHeader'],
                }),
              ),
              kind: 'library',
            }
          : {
              ...nodeBase(
                element(
                  id,
                  name,
                  { status: 'warning', statusReason: 'module-not-found' },
                  { direct: true, rule: 'module-lookup', sources: ['fileHeader'] },
                ),
              ),
              kind: 'module',
              moduleName: name,
            },
      );
    }
    return id;
  };

  for (const file of files) {
    const from = fileId(file.relativePath);
    const modules = new Map<string, { names: string[]; grouped: boolean; status: Status }>();
    for (const item of file.imports) {
      const inProject = item.relativePath !== null;
      if (inProject && !shown.has(item.relativePath!)) {
        continue; // Announced by the limitation below.
      }
      const to = inProject ? fileId(item.relativePath!) : outsideNode(item);
      const entry = modules.get(to) ?? {
        names: [],
        grouped: !inProject && item.found,
        status: item.found
          ? { status: 'not-applicable' as const, statusReason: 'import-resolved' as const }
          : { status: 'warning' as const, statusReason: 'module-not-found' as const },
      };
      entry.names.push(item.module);
      modules.set(to, entry);
    }
    for (const [to, { names, grouped, status }] of modules) {
      edges.push({
        ...element(`edge:imports:${from}>${to}`, 'imports', status, {
          direct: !grouped,
          rule: grouped ? 'imports-grouped' : 'import-in-header',
          sources: ['fileHeader'],
        }),
        kind: 'import',
        from,
        to,
        names,
      });
    }
  }
  nodes.push(...Array.from(outside.values()).sort((a, b) => a.label.localeCompare(b.label)));

  const limitations: FlowLimitation[] = ['init-hidden'];
  if (observation.files.length > files.length) {
    limitations.push('files-truncated');
  }
  const coverage: CoverageEntry[] = [
    { id: 'files-shown', count: files.length, total: observation.files.length },
    { id: 'files-unreadable', count: observation.files.filter((f) => !f.readable).length },
    { id: 'files-header-error', count: observation.files.filter((f) => f.headerError).length },
  ];
  return {
    schemaVersion: 1,
    scope: 'project',
    relativePath: null,
    documentVersion: null,
    freshness: 'current',
    nodes,
    edges,
    diagnostics: [],
    limitations,
    coverage,
    targets,
    leanVersion: observation.leanVersion,
    capturedAt: observation.capturedAt,
  };
}

const isBefore = (a: DocumentPosition, b: DocumentPosition) =>
  a.line < b.line || (a.line === b.line && a.character < b.character);
const contains = (range: DocumentRange, position: DocumentPosition) =>
  !isBefore(position, range.start) && isBefore(position, range.end);

export interface FileGraphInput {
  relativePath: string;
  documentVersion: number;
  documentText: string;
  /** Declarations located by the Lean server. */
  declarations: DocumentDeclaration[];
  diagnostics: Diagnostic[];
  observation: FileObservation;
}

/**
 * Map of the declarations of one file. A constant belongs to the innermost
 * declaration whose range, given by Lean, contains its position: constructors,
 * projections and recursors thus count for the type they come from. Names are
 * never compared. Declarations the server leaves out of its outline, as it does
 * for `mutual` blocks, are taken from Lean's environment. Pure.
 */
export function buildFileGraph(input: FileGraphInput): ProjectGraph {
  const { relativePath, diagnostics } = input;
  // The kernel's acceptance stands only for the session's Lean and options.
  const environment = input.observation.environment;
  const observation: FileObservation =
    environment && environment.status !== 'equivalent'
      ? {
          ...input.observation,
          constants: input.observation.constants.map((constant) =>
            constant.kernel.verdict === 'accepted'
              ? { ...constant, kernel: { verdict: 'unknown' as const } }
              : constant,
          ),
        }
      : input.observation;
  const element = elementFactory(input.documentVersion, observation.capturedAt);
  const lines = input.documentText.split('\n');
  interface Item {
    id: string;
    name: string;
    range: DocumentRange;
    keyword: string | null;
    target: GraphTarget | null;
  }
  const occurrences = new Map<string, number>();
  const listed = input.declarations.map((declaration): Item => {
    const { name, range, keyword } = declaration;
    const occurrence = occurrences.get(name) ?? 0;
    occurrences.set(name, occurrence + 1);
    return {
      id: `declaration:${occurrence}:${name}`,
      name,
      range,
      keyword: keyword ?? null,
      target: { relativePath, declaration: { name, occurrence } },
    };
  });
  const unlisted: Item[] = [];
  const owned = observation.constants.map((constant): Item => {
    let best: Item | null = null;
    for (const item of listed) {
      // On equal ranges, the later symbol is the nested one.
      if (
        contains(item.range, constant.position) &&
        (!best || !isBefore(item.range.start, best.range.start))
      ) {
        best = item;
      }
    }
    best ??= unlisted.find((item) => contains(item.range, constant.position)) ?? null;
    if (!best) {
      const { name, range } = constant;
      best = { id: `constant:${name}`, name, range, keyword: null, target: null };
      unlisted.push(best);
    }
    return best;
  });
  const all = [...listed, ...unlisted].sort((a, b) =>
    isBefore(a.range.start, b.range.start) ? -1 : isBefore(b.range.start, a.range.start) ? 1 : 0,
  );
  const shown = all.slice(0, MAX_DECLARATIONS);
  const shownIds = new Set(shown.map((item) => item.id));
  const owners = owned.map(({ id }) => (shownIds.has(id) ? id : null));

  const nodes: FlowNode[] = [];
  const targets: Record<string, GraphTarget> = {};
  let hasUnknown = false;
  for (const { id, name, range, keyword, target } of shown) {
    const own = observation.constants.filter((_, index) => owners[index] === id);
    const inRange = diagnostics.filter((diagnostic) => contains(range, diagnostic.range.start));
    const axioms = new Set(own.flatMap((constant) => constant.axioms ?? []));
    const status = ((): Status => {
      if (inRange.some((diagnostic) => diagnostic.severity === 'error')) {
        return { status: 'error', statusReason: 'errors-in-declaration' };
      }
      const refusals = own.flatMap(({ kernel }) => (kernel.verdict === 'refused' ? [kernel] : []));
      if (refusals.length > 0) {
        return {
          status: 'error',
          statusReason: refusals.some((refusal) =>
            own.some((constant) => constant.name === refusal.constant),
          )
            ? 'kernel-refused'
            : 'kernel-refused-dependency',
        };
      }
      if (inRange.some(isSorryWarning)) {
        return { status: 'warning', statusReason: 'uses-sorry' };
      }
      if (own.length === 0) {
        return { status: 'unverified', statusReason: 'no-constant' };
      }
      if (axioms.has(SORRY_AXIOM)) {
        return { status: 'warning', statusReason: 'sorry-in-dependency' };
      }
      if (own.some((constant) => constant.kind === 'axiom')) {
        return { status: 'warning', statusReason: 'non-standard-axiom' };
      }
      if (Array.from(axioms).some((name) => !STANDARD_AXIOMS.has(name))) {
        return { status: 'warning', statusReason: 'non-standard-axioms' };
      }
      if (
        own.some((constant) =>
          kernelMayBeBypassed(constant.kernel, input.documentText, environment),
        )
      ) {
        return { status: 'unverified', statusReason: 'kernel-bypass-undecided' };
      }
      return own.some((constant) => constant.axioms === null)
        ? { status: 'unverified', statusReason: 'dependency-sorry-unknown' }
        : { status: 'validated', statusReason: 'accepted-dependency' };
    })();
    hasUnknown ||= own.length === 0;
    const base = {
      ...nodeBase(
        element(id, name, status, {
          direct: true,
          rule: 'reported-by-lean',
          sources: [
            ...(target ? ['documentSymbol' as const] : []),
            'diagnostics',
            'leanEnvironment',
          ],
        }),
        relativePath,
      ),
      range,
      code: sliceDocumentRange(lines, range),
      diagnosticIds: inRange.map((diagnostic) => diagnostic.id),
      qualifiedName: name,
      signatureText: null,
    };
    const isProof =
      own.some((constant) => constant.kind === 'theorem') &&
      own.every((constant) => constant.kind === 'theorem');
    nodes.push(
      isProof || keyword === 'theorem' || keyword === 'lemma' || keyword === 'example'
        ? { ...base, kind: 'theorem', keyword: keyword ?? 'theorem', proofStyle: 'unknown' }
        : { ...base, kind: 'definition', keyword },
    );
    if (target) {
      targets[id] = target;
    }
  }

  const links = new Map<
    string,
    { from: string; to: string; names: Set<string>; inStatement: boolean; inProof: boolean }
  >();
  const link = (from: string, to: string | null, name: string, inProof: boolean) => {
    if (to === null || to === from) {
      return;
    }
    const key = `${from}>${to}`;
    const entry = links.get(key) ?? {
      from,
      to,
      names: new Set<string>(),
      inStatement: false,
      inProof: false,
    };
    entry.names.add(name);
    entry.inProof ||= inProof;
    entry.inStatement ||= !inProof;
    links.set(key, entry);
  };
  const usedFiles = new Map<string, FileObservation['imported']>();
  observation.constants.forEach((constant, index) => {
    const from = owners[index];
    if (!from) {
      return;
    }
    for (const uses of [constant.statement, constant.proof]) {
      const inProof = uses === constant.proof;
      for (const target of uses.local) {
        link(from, owners[target] ?? null, observation.constants[target]?.name ?? '', inProof);
      }
      for (const target of uses.imported) {
        const used = observation.imported[target];
        if (used) {
          const members = usedFiles.get(used.relativePath) ?? [];
          usedFiles.set(used.relativePath, members.includes(used) ? members : [...members, used]);
          link(from, `file:${used.relativePath}`, used.name, inProof);
        }
      }
    }
  });
  for (const [file, members] of Array.from(usedFiles).sort(([a], [b]) => a.localeCompare(b))) {
    const id = `file:${file}`;
    nodes.push({
      ...nodeBase(
        element(
          id,
          file,
          members.some((member) => member.usesSorry)
            ? { status: 'warning', statusReason: 'grouping-reservation' }
            : members.some((member) => member.usesSorry === null)
              ? { status: 'unverified', statusReason: 'dependency-sorry-unknown' }
              : GROUPING,
          { direct: false, rule: 'constants-grouped', sources: ['leanEnvironment'] },
        ),
        file,
      ),
      kind: 'file',
    });
    targets[id] = { relativePath: file };
  }

  // Calls between members of a mutual block, seen in the source only.
  const calls = new Map<string, { from: string; to: string; names: Set<string> }>();
  observation.constants.forEach((constant, index) => {
    const from = owners[index];
    for (const target of constant.sourceCalls ?? []) {
      const to = owners[target] ?? null;
      if (!from || to === null || to === from || links.has(`${from}>${to}`)) {
        continue;
      }
      const entry = calls.get(`${from}>${to}`) ?? { from, to, names: new Set<string>() };
      entry.names.add(observation.constants[target]?.name ?? '');
      calls.set(`${from}>${to}`, entry);
    }
  });

  const statusOf = new Map(nodes.map((node) => [node.id, node]));
  const callEdges = Array.from(calls.values()).map((item): DependencyEdge => ({
    ...element(`edge:calls:${item.from}>${item.to}`, 'called-in-source', statusOf.get(item.to)!, {
      direct: true,
      rule: 'reference-in-source',
      sources: ['leanEnvironment'],
    }),
    kind: 'dependency',
    relation: 'called-in-source',
    from: item.from,
    to: item.to,
    names: Array.from(item.names).sort((a, b) => a.localeCompare(b)),
  }));
  const edges = Array.from(links.values()).map((item): DependencyEdge => {
    const relation = !item.inProof
      ? 'used-in-statement'
      : item.inStatement
        ? 'used-in-both'
        : 'used-in-proof';
    return {
      ...element(`edge:uses:${item.from}>${item.to}`, relation, statusOf.get(item.to)!, {
        direct: false,
        rule: 'constant-in-declaration',
        sources: ['leanEnvironment', 'documentSymbol'],
      }),
      kind: 'dependency',
      relation,
      from: item.from,
      to: item.to,
      names: Array.from(item.names).sort((a, b) => a.localeCompare(b)),
    };
  });

  const limitations: FlowLimitation[] = ['libraries-hidden'];
  if (unlisted.length > 0) {
    limitations.push('declarations-outside-outline');
  }
  if (hasUnknown) {
    limitations.push('declarations-without-constant');
  }
  if (all.length > shown.length) {
    limitations.push('declarations-truncated');
  }
  if (observation.constants.some((constant) => constant.kernel.verdict === 'unknown')) {
    limitations.push('kernel-undecided');
  }
  if ((observation.hiddenRefusals ?? []).length > 0) {
    limitations.push('kernel-refused-unlocated');
  }
  limitations.push(...analysisLimitations(environment, observation.kernelScope));
  const verdicts = (verdict: KernelObservation['verdict']) =>
    observation.constants.filter((constant) => constant.kernel.verdict === verdict).length;
  const coverage: CoverageEntry[] = [
    { id: 'declarations-shown', count: shown.length, total: all.length },
    {
      id: 'declarations-without-constant',
      count: shown.filter((item) => !owners.includes(item.id)).length,
    },
    { id: 'kernel-accepted', count: verdicts('accepted'), total: observation.constants.length },
    { id: 'kernel-refused', count: verdicts('refused'), total: observation.constants.length },
    { id: 'kernel-undecided', count: verdicts('unknown'), total: observation.constants.length },
  ];
  return {
    schemaVersion: 1,
    scope: 'file',
    relativePath,
    documentVersion: input.documentVersion,
    freshness: 'current',
    nodes,
    edges: [...edges, ...callEdges],
    coverage,
    diagnostics,
    limitations,
    targets,
    leanVersion: observation.leanVersion,
    capturedAt: observation.capturedAt,
  };
}

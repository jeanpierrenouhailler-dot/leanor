import { describe, expect, it } from 'vitest';
import {
  buildFileGraph,
  buildProjectGraph,
  markFlowStale,
  type DocumentDeclaration,
  type FileObservation,
  type ObservedHeader,
} from '@lvl/proof-model';
import { highlightOf, layoutGraph, neighbourOf } from '@lvl/visualizations';
import { parseFileAnalysis, parseHeaders } from '../../services/lean-bridge/src/dependencyAnalysis';

const capturedAt = '2026-12-20T10:00:00.000Z';
const header = (
  relativePath: string,
  imports: Array<[module: string, file: string | null, found?: boolean]> = [],
  change: Partial<ObservedHeader> = {},
): ObservedHeader => ({
  relativePath,
  readable: true,
  headerError: false,
  imports: imports.map(([module, file, found = true]) => ({ module, relativePath: file, found })),
  ...change,
});
const project = (files: ObservedHeader[]) =>
  buildProjectGraph({ leanVersion: '4.14.0', capturedAt, files });

describe('buildProjectGraph', () => {
  it('links files by their resolved imports and groups libraries', () => {
    const graph = project([
      header('A.lean', [
        ['Lib.B', 'src/B.lean'],
        ['Mathlib.X', null],
        ['Mathlib.Y', null],
        ['Gone.Z', null, false],
      ]),
      header('src/B.lean'),
    ]);
    expect(graph.edges.map((edge) => [edge.from, edge.to, edge.names])).toEqual([
      ['file:A.lean', 'file:src/B.lean', ['Lib.B']],
      ['file:A.lean', 'library:Mathlib', ['Mathlib.X', 'Mathlib.Y']],
      ['file:A.lean', 'missing:Gone.Z', ['Gone.Z']],
    ]);
    expect(graph.edges.map((edge) => edge.provenance.category)).toEqual([
      'lean-direct',
      'lean-computed',
      'lean-direct',
    ]);
    expect(graph.targets).toEqual({
      'file:A.lean': { relativePath: 'A.lean' },
      'file:src/B.lean': { relativePath: 'src/B.lean' },
    });
  });

  it('never presents a file as validated', () => {
    const graph = project([
      header('Ok.lean'),
      header('Missing.lean', [['Gone', null, false]]),
      header('Broken.lean', [], { headerError: true }),
      header('Locked.lean', [], { readable: false }),
    ]);
    expect(
      graph.nodes
        .filter((node) => node.kind === 'file')
        .map((node) => [node.status, node.statusReason]),
    ).toEqual([
      ['unverified', 'file-not-checked'],
      ['warning', 'imports-missing-module'],
      ['error', 'header-error'],
      ['unverified', 'file-unreadable'],
    ]);
    expect(graph.nodes.some((node) => node.status === 'validated')).toBe(false);
  });

  it('does not turn a file left out of a very large project into a library', () => {
    const files = Array.from({ length: 501 }, (_, i) => header(`F${i}.lean`));
    files[0] = header('F0.lean', [['F500', 'F500.lean']]);
    const graph = project(files);
    expect(graph.nodes).toHaveLength(500);
    expect(graph.edges).toEqual([]);
    expect(graph.limitations).toContain('files-truncated');
  });
});

const TEXT = [
  'structure P where',
  '  x : Nat',
  'theorem a : True := trivial',
  'theorem b : True := a',
  'example : True := a',
  'axiom choose : False',
].join('\n');
const declaration = (name: string, line: number, keyword: string, endLine = line) => {
  const end = { line: endLine, character: TEXT.split('\n')[endLine]!.length };
  return {
    id: name,
    name,
    kind: 'other',
    keyword,
    detail: null,
    range: { start: { line, character: 0 }, end },
    selectionRange: { start: { line, character: 8 }, end },
    origin: 'lean-lsp',
  } as DocumentDeclaration;
};
const uses = (local: number[] = [], imported: number[] = []) => ({ local, imported });
const constant = (
  name: string,
  kind: 'theorem' | 'def' | 'inductive' | 'axiom',
  line: number,
  change: Partial<FileObservation['constants'][number]> = {},
): FileObservation['constants'][number] => ({
  name,
  kind,
  position: { line, character: 8 },
  range: { start: { line, character: 0 }, end: { line, character: 40 } },
  statement: uses(),
  proof: uses(),
  axioms: [],
  kernel: { verdict: 'accepted' },
  ...change,
});

function fileGraph(change: { constants?: FileObservation['constants'] } = {}) {
  return buildFileGraph({
    relativePath: 'A.lean',
    documentVersion: 3,
    documentText: TEXT,
    declarations: [
      declaration('P', 0, 'structure', 1),
      declaration('a', 2, 'theorem'),
      declaration('b', 3, 'theorem'),
      declaration('example', 4, 'example'),
      declaration('choose', 5, 'axiom'),
    ],
    diagnostics: [],
    observation: {
      leanVersion: '4.14.0',
      capturedAt,
      constants: change.constants ?? [
        constant('P', 'inductive', 0),
        constant('P.x', 'def', 1, { statement: uses([0]), proof: uses([0]) }),
        constant('a', 'theorem', 2, { statement: uses([1]), axioms: ['sorryAx'] }),
        constant('b', 'theorem', 3, { proof: uses([2], [0]), axioms: ['sorryAx'] }),
        constant('choose', 'axiom', 5, { axioms: ['choose'] }),
      ],
      imported: [
        { name: 'Other.c', module: 'Other', relativePath: 'Other.lean', usesSorry: false },
      ],
    },
  });
}

describe('buildFileGraph', () => {
  it('attributes generated constants to the declaration holding their position', () => {
    const graph = fileGraph();
    expect(graph.edges.map((edge) => [edge.from, edge.to, edge.names])).toEqual([
      ['declaration:0:a', 'declaration:0:P', ['P.x']],
      ['declaration:0:b', 'declaration:0:a', ['a']],
      ['declaration:0:b', 'file:Other.lean', ['Other.c']],
    ]);
    expect(graph.edges.map((edge) => edge.kind === 'dependency' && edge.relation)).toEqual([
      'used-in-statement',
      'used-in-proof',
      'used-in-proof',
    ]);
    expect(graph.targets['declaration:0:b']).toEqual({
      relativePath: 'A.lean',
      declaration: { name: 'b', occurrence: 0 },
    });
  });

  it('gives each declaration the status its axioms allow', () => {
    const status = Object.fromEntries(
      fileGraph().nodes.map((node) => [node.label, `${node.status}/${node.statusReason}`]),
    );
    expect(status).toEqual({
      P: 'validated/accepted-dependency',
      a: 'warning/sorry-in-dependency',
      b: 'warning/sorry-in-dependency',
      example: 'unverified/no-constant',
      choose: 'warning/non-standard-axiom',
      'Other.lean': 'not-applicable/grouping',
    });
  });

  it('reports the declarations the kernel refuses, and those relying on them', () => {
    const refused = { verdict: 'refused' as const, constant: 'a', text: '(kernel) mismatch' };
    const graph = fileGraph({
      constants: [
        constant('P', 'inductive', 0, { kernel: { verdict: 'unknown' } }),
        constant('a', 'theorem', 2, { kernel: refused }),
        constant('b', 'theorem', 3, { kernel: refused, axioms: ['sorryAx'] }),
      ],
    });
    const statusOf = (label: string) => graph.nodes.find((node) => node.label === label)!;
    expect(statusOf('a')).toMatchObject({ status: 'error', statusReason: 'kernel-refused' });
    expect(statusOf('b')).toMatchObject({
      status: 'error',
      statusReason: 'kernel-refused-dependency',
    });
    expect(statusOf('P').status).toBe('validated');
    expect(graph.limitations).toContain('kernel-undecided');
    expect(fileGraph().limitations).not.toContain('kernel-undecided');
  });

  it('does not validate a declaration whose axioms were not determined', () => {
    const graph = fileGraph({ constants: [constant('a', 'theorem', 2, { axioms: null })] });
    expect(graph.nodes.find((node) => node.label === 'a')?.status).toBe('unverified');
  });

  it('keeps the declarations the outline leaves out, without a map to open', () => {
    const block = { start: { line: 8, character: 0 }, end: { line: 9, character: 40 } };
    const graph = fileGraph({
      constants: [
        constant('a', 'theorem', 2, { proof: uses([1]) }),
        constant('M', 'inductive', 8, { range: block }),
        constant('M.mk', 'def', 9, { statement: uses([1]) }),
      ],
    });
    expect(graph.nodes.find((node) => node.label === 'M')).toMatchObject({
      status: 'validated',
      provenance: { sources: ['diagnostics', 'leanEnvironment'] },
    });
    expect(graph.nodes.some((node) => node.label === 'M.mk')).toBe(false);
    expect(graph.edges.map((edge) => [edge.from, edge.to])).toEqual([
      ['declaration:0:a', 'constant:M'],
    ]);
    expect(graph.targets['constant:M']).toBeUndefined();
    expect(graph.limitations).toContain('declarations-outside-outline');
  });

  it('withdraws every status once the code changed', () => {
    const stale = markFlowStale(fileGraph());
    expect(stale.freshness).toBe('stale');
    expect(stale.nodes.some((node) => node.status === 'validated')).toBe(false);
    expect(stale.targets).toEqual(fileGraph().targets);
  });
});

describe('layoutGraph', () => {
  it('places every file above the ones it imports, without overlap', () => {
    const layout = layoutGraph(
      project([
        header('C.lean'),
        header('Alone.lean'),
        header('B.lean', [['C', 'C.lean']]),
        header('A.lean', [
          ['B', 'B.lean'],
          ['C', 'C.lean'],
        ]),
      ]),
    );
    const depth = (file: string) => layout.byId.get(`file:${file}`)!.depth;
    expect([depth('A.lean'), depth('B.lean'), depth('C.lean'), depth('Alone.lean')]).toEqual([
      0, 1, 2, 3,
    ]);
    expect(new Set(layout.nodes.map((item) => `${item.x}:${item.y}`)).size).toBe(4);
    expect(neighbourOf(layout, 'file:A.lean', 'down')).toBe('file:B.lean');
    expect(neighbourOf(layout, 'file:B.lean', 'up')).toBe('file:A.lean');
    const highlight = highlightOf(layout, { type: 'node', id: 'file:C.lean' });
    expect([...highlight.nodes].sort()).toEqual(['file:A.lean', 'file:B.lean', 'file:C.lean']);
    expect(highlight.edges.size).toBe(2);
  });

  it('survives cycles and very long chains', () => {
    const cycle = layoutGraph(
      project([
        header('A.lean', [['B', 'B.lean']]),
        header('B.lean', [['A', 'A.lean']]),
        header('Self.lean', [['Self', 'Self.lean']]),
      ]),
    );
    expect(cycle.nodes).toHaveLength(3);
    expect(cycle.edges).toHaveLength(3);
    const chain = layoutGraph(
      project(
        Array.from({ length: 500 }, (_, i) =>
          header(`F${i}.lean`, i < 499 ? [[`F${i + 1}`, `F${i + 1}.lean`]] : []),
        ),
      ),
    );
    expect(chain.byId.get('file:F499.lean')!.depth).toBe(499);
  });

  it('wraps wide rows', () => {
    const layout = layoutGraph(project(Array.from({ length: 30 }, (_, i) => header(`F${i}.lean`))));
    expect(Math.max(...layout.nodes.map((item) => item.depth))).toBe(4);
    expect(new Set(layout.nodes.map((item) => `${item.x}:${item.y}`)).size).toBe(30);
  });
});

describe('probe results', () => {
  const files = [{ relativePath: 'A.lean', text: null }];
  it('refuses anything unexpected', () => {
    for (const text of [
      '{}',
      '{"files":[]}',
      '{"files":[{"imports":[{"module":"B","file":7,"found":true}]}]}',
      '{"files":[{"imports":[{"file":0}]}]}',
    ]) {
      expect(() => parseHeaders(text, files), text).toThrow();
    }
    const range = { line: 0, character: 0, endLine: 0, endCharacter: 1 };
    const one = (change: object) =>
      JSON.stringify({
        errorLines: [],
        imported: [],
        constants: [
          {
            name: 'a',
            range,
            nameRange: range,
            statement: uses(),
            proof: uses(),
            kernel: { verdict: 'accepted' },
            ...change,
          },
        ],
      });
    expect(parseFileAnalysis(one({}), files).observation.constants).toHaveLength(1);
    for (const change of [
      { proof: uses([1]) },
      { proof: uses([], [0]) },
      { name: 3 },
      { range: null },
      { kernel: null },
    ]) {
      expect(() => parseFileAnalysis(one(change), files), JSON.stringify(change)).toThrow();
    }
  });
});

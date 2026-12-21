import { describe, expect, it } from 'vitest';
import { compareFlows, earlierVersions, markFlowStale, recordVersion } from '@lvl/proof-model';
import {
  clearVersions,
  loadVersions,
  mergeVersions,
  saveVersions,
} from '../../apps/web/src/versionHistory';
import { flowOf } from '../fixtures/flows';

describe('versions of a declaration', () => {
  const v1 = flowOf(['constructor', 'exact hP', 'exact hQ']);

  it('keeps only what Lean finished with, once per change', () => {
    let versions = recordVersion([], v1);
    expect(versions).toEqual([v1]);
    expect(recordVersion(versions, v1)).toBe(versions);
    expect(recordVersion(versions, markFlowStale(flowOf(['sorry'], { version: 2 })))).toBe(
      versions,
    );
    // Read again, same text and verdict: replaced, not added.
    const moved = flowOf(['constructor', 'exact hP', 'exact hQ'], { version: 2 });
    versions = recordVersion(versions, moved);
    expect(versions).toEqual([moved]);
    const broken = flowOf(['constructor', 'exact hQ', 'exact hQ'], { version: 3, error: true });
    versions = recordVersion(versions, broken);
    expect(versions).toHaveLength(2);
    expect(earlierVersions(versions, broken)).toEqual([moved]);
    for (let i = 0; i < 12; i += 1) {
      versions = recordVersion(versions, flowOf([`exact h${i}`], { version: 4 + i }));
    }
    expect(versions).toHaveLength(8);
  });

  it('never trades an analysed version for a lesser reading of the same text', () => {
    const analysed = { ...v1, dependencies: { total: 1, shown: 1, leanVersion: '4' } };
    const versions = recordVersion([], analysed);
    expect(
      recordVersion(versions, flowOf(['constructor', 'exact hP', 'exact hQ'], { version: 2 })),
    ).toBe(versions);
  });
});

describe('compareFlows', () => {
  const before = flowOf(['constructor', 'exact hP', 'exact hQ']);

  it('finds nothing between two readings of the same text', () => {
    const again = flowOf(['constructor', 'exact hP', 'exact hQ'], { version: 2 });
    const result = compareFlows(before, again);
    expect(result.steps).toEqual({ changes: [], unchanged: 3 });
    expect(result.goals.changes).toEqual([]);
    expect(result.code.every((line) => line.kind === 'same')).toBe(true);
    expect(result.statementChanged).toBe(false);
  });

  it('tells added, removed and changed steps, and points to the current element', () => {
    const after = flowOf(['constructor', 'exact hQ', 'exact hQ'], { version: 2, error: true });
    const result = compareFlows(before, after);
    expect(result.status).toEqual({ before: 'validated', after: 'error' });
    const moves = result.steps.changes.filter((c) => c.kind !== 'status');
    expect(moves.map((c) => [c.kind, c.label])).toEqual([
      ['removed', 'exact hP'],
      ['added', 'exact hQ'],
    ]);
    // The error also changed the status of steps whose text did not change.
    for (const change of result.steps.changes.filter((c) => c.kind === 'status')) {
      expect(change.before).not.toBe(change.after);
    }
    const added = moves[1]!;
    expect(after.nodes.find((n) => n.id === added.nodeId)?.label).toBe('exact hQ');
    expect(result.code.filter((l) => l.kind !== 'same').map((l) => [l.kind, l.text])).toEqual([
      ['removed', '  exact hP'],
      ['added', '  exact hQ'],
    ]);
    expect(
      compareFlows(before, flowOf(['constructor'], { statement: 'other' })).statementChanged,
    ).toBe(true);
  });

  it('compares dependencies only when both versions were fully analysed', () => {
    const result = compareFlows(before, before);
    expect(result.dependencies).toBeNull();
    expect(result.axioms).toBeNull();
    const cut = { ...before, dependencies: { total: 600, shown: 500, leanVersion: '4' } };
    expect(compareFlows(cut, cut).dependencies).toBeNull();
    const full = { ...before, dependencies: { total: 0, shown: 0, leanVersion: '4' } };
    expect(compareFlows(full, full).dependencies).toEqual({ changes: [], unchanged: 0 });
  });

  it('matches goals by what they say, never by the identifiers of Lean', () => {
    const renamed = flowOf(['constructor', 'exact hP', 'exact hQ'], { version: 7 });
    expect(compareFlows(before, renamed).goals).toMatchObject({ changes: [] });
  });
});

describe('history kept after closing', () => {
  const at = (flow: ReturnType<typeof flowOf>, capturedAt: string) => ({ ...flow, capturedAt });
  const old = at(flowOf(['exact hP']), '2026-01-01T00:00:00.000Z');
  const now = at(flowOf(['exact hQ']), '2026-01-02T00:00:00.000Z');

  it('continues with the versions of this session, without doubling any', () => {
    expect(mergeVersions([old], [now])).toEqual([old, now]);
    expect(mergeVersions([old, now], [now])).toEqual([old, now]);
    expect(mergeVersions([], [now])).toEqual([now]);
    const reopened = at(old, '2026-01-03T00:00:00.000Z');
    expect(mergeVersions([old], [reopened])).toEqual([reopened]);
  });

  it('works without any storage, and says that nothing is kept', async () => {
    // Node has no IndexedDB, like a browser that refuses it.
    expect(await loadVersions('x')).toEqual([]);
    expect(await saveVersions('x', [old])).toBe(false);
    expect(await clearVersions(null)).toBe(false);
  });
});

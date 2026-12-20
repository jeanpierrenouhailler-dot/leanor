import { describe, expect, it } from 'vitest';
import { aiFocusOf, buildFlowAiRequest, markFlowStale } from '@lvl/proof-model';
import { flowOf } from '../fixtures/flows';

describe('what the AI assistant receives about an element of the map', () => {
  const flow = flowOf(['constructor', 'exact hP', 'exact hQ']);
  const byLabel = (label: string) => flow.nodes.find((node) => node.label === label)!;

  it('sends a step with its tactic, the goals Lean tied to it and its status', () => {
    const step = byLabel('exact hP');
    const request = buildFlowAiRequest(flow, step.id, 'fr')!;
    expect(request).toMatchObject({
      language: 'fr',
      focus: 'step',
      targetId: step.id,
      theoremName: 'demo',
      tacticSource: 'exact hP',
      verificationStatus: 'validated (accepted-by-lean)',
    });
    // Exactly the goals the map ties to the step, as Lean reported them.
    const linked = flow.edges
      .filter((edge) => edge.from === step.id || edge.to === step.id)
      .map((edge) => flow.nodes.find((n) => n.id === (edge.from === step.id ? edge.to : edge.from)))
      .filter((n) => n?.kind === 'goal')
      .map((n) => `⊢ ${(n as { targetText: string }).targetText}`);
    expect(linked.length).toBeGreaterThan(0);
    expect(request.goalText).toBe(linked.join('\n\n'));
    expect(request.codeSnippet).toBe('exact hP');
  });

  it('sends the declaration with its code, and the verdict with every message of Lean', () => {
    const root = flow.nodes.find((node) => node.id === flow.rootNodeId)!;
    expect(buildFlowAiRequest(flow, root.id, 'en')).toMatchObject({
      focus: 'declaration',
      codeSnippet: root.code,
    });
    const broken = flowOf(['constructor', 'exact hQ', 'exact hQ'], { version: 2, error: true });
    const verdict = broken.nodes.find((node) => node.kind === 'validation')!;
    expect(buildFlowAiRequest(broken, verdict.id, 'fr')).toMatchObject({
      focus: 'verdict',
      diagnostics: ['error: type mismatch'],
    });
  });

  it('never sends the address of the folder, and keeps within the limits of the bridge', () => {
    for (const node of flow.nodes) {
      const request = buildFlowAiRequest(flow, node.id, 'fr');
      if (!request) continue;
      expect(JSON.stringify(request)).not.toContain('/home/someone');
      expect(request.codeSnippet?.length ?? 0).toBeLessThanOrEqual(2500);
      expect(request.goalText?.length ?? 0).toBeLessThanOrEqual(2000);
      expect(request.diagnostics.length).toBeLessThanOrEqual(10);
      expect(request.verificationStatus!.length).toBeLessThanOrEqual(100);
    }
    const long = flowOf([`exact ${'h'.repeat(5000)}`]);
    const step = long.nodes.find((node) => node.kind === 'step')!;
    expect(buildFlowAiRequest(long, step.id, 'fr')!.codeSnippet!.length).toBe(2500);
  });

  it('explains nothing on a stale map, nor an unknown element', () => {
    expect(buildFlowAiRequest(markFlowStale(flow), byLabel('exact hP').id, 'fr')).toBeNull();
    expect(buildFlowAiRequest(flow, 'nope', 'fr')).toBeNull();
    expect(aiFocusOf(byLabel('exact hP'), flow)).toBe('step');
  });
});

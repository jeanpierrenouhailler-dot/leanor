import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LocalLeanBridgeService, type BridgeConfig } from '@lvl/lean-bridge';
import {
  createProtocolTestLspTransport,
  type ProtocolFixtureTracker,
} from '../fixtures/stdioLspFixture';

describe('LeanBridgeService LSP transport lifecycle (stdio protocol fixture)', () => {
  it('handles startSession, openDocument, updateDocument, proofTimeline, rpc release, stopSession, and reconnection', async () => {
    const demoRoot = path.resolve(process.cwd(), 'lean/examples');
    const demoProjectPath = path.resolve(demoRoot, 'phase0-demo');
    const config: BridgeConfig = {
      host: '127.0.0.1',
      port: 0,
      allowedRoots: [demoRoot],
      allowedOrigins: [],
      maxConcurrentSessions: 2,
      commandTimeoutMs: 3000,
      lspRequestTimeoutMs: 3000,
      tokenTtlMs: 60000,
    };

    const tracker: ProtocolFixtureTracker = {
      keepAliveCount: 0,
      releasedUris: [],
    };
    const fileProgressEvents: unknown[] = [];

    const service = new LocalLeanBridgeService({
      config,
      demoProjectPath,
      customTransportFactory: () => createProtocolTestLspTransport(tracker),
    });

    service.on('fileProgress', (payload) => {
      fileProgressEvents.push(payload);
    });

    const session1 = await service.startSession(demoProjectPath);
    expect(session1.state).toBe('ready');

    const opened = await service.openDocument(session1.id, 'Phase0Demo/Basic.lean');
    expect(opened.diagnostics).toHaveLength(0);
    expect(opened.verification.status).toBe('verified_by_lean');
    expect(fileProgressEvents.length).toBeGreaterThanOrEqual(1);

    const proof = await service.getProofInformation(session1.id, 'Phase0Demo/Basic.lean', 4, 2);
    expect(proof.snapshot.availability).toBe('available');
    expect(proof.snapshot.origin).toBe('lean-rpc');
    expect(proof.snapshot.goals[0]?.targetTypeText).toBe('n + 0 = n');
    expect(proof.snapshot.goals[0]?.targetTypeNodes?.kind).toBe('append');
    expect(proof.snapshot.goals[0]?.hypotheses[0]?.typeNodes?.kind).toBe('tag');

    const symbols = await service.getDocumentSymbols(session1.id, 'Phase0Demo/Basic.lean');
    expect(symbols.declarations).toHaveLength(1);
    expect(symbols.declarations[0]?.name).toBe('Phase0Demo.implication_demo');
    expect(symbols.declarations[0]?.kind).toBe('theorem');

    const rpcPopup = await service.getSubexprInfo(
      session1.id,
      'Phase0Demo/Basic.lean',
      4,
      2,
      { p: 12 },
      'n + 0',
    );
    expect(rpcPopup.info?.origin).toBe('lean-rpc');
    expect(rpcPopup.info?.typeText).toBe('Nat');
    expect(rpcPopup.info?.explicitExprText).toBe('@Nat.add n 0');

    const hoverPopup = await service.getSubexprInfo(
      session1.id,
      'Phase0Demo/Basic.lean',
      4,
      2,
      undefined,
      'Nat',
    );
    expect(hoverPopup.info?.origin).toBe('lean-lsp');
    expect(hoverPopup.info?.typeText).toContain('Nat : Type');

    const timelineRes = await service.getProofTimeline(
      session1.id,
      'Phase0Demo/Basic.lean',
      [
        { line: 4, character: 2, label: 'rw [Nat.add_zero]' },
        { line: 6, character: 2, label: 'done' },
      ],
      'Phase0Demo.implication_demo',
    );
    expect(timelineRes.timeline.availability).toBe('available');
    expect(timelineRes.timeline.origin).toBe('lean-rpc');
    expect(timelineRes.timeline.theoremName).toBe('Phase0Demo.implication_demo');
    expect(timelineRes.timeline.steps).toHaveLength(2);
    expect(timelineRes.timeline.steps[0]?.step.goalsAfterCount).toBe(1);
    expect(timelineRes.timeline.steps[1]?.step.goalsAfterCount).toBe(0);
    expect(timelineRes.timeline.steps[1]?.diff?.removedHypotheses).toContain('n : Nat');
    expect(timelineRes.timeline.graph?.nodes).toHaveLength(2);
    expect(timelineRes.timeline.graph?.nodes[1]?.status).toBe('closed');

    // Phase 3: test mvarId branching & LSP-resolved dependencies (`rw [Nat.zero_add]` at line 17 of Basic.lean)
    const phase3Timeline = await service.getProofTimeline(
      session1.id,
      'Phase0Demo/Basic.lean',
      [
        { line: 14, character: 2, label: 'by' },
        { line: 15, character: 2, label: 'constructor' },
        { line: 16, character: 2, label: 'exact hP' },
        { line: 17, character: 19, label: 'rw [Nat.zero_add]' },
      ],
      'Phase0Demo.zero_add_demo',
    );
    expect(phase3Timeline.timeline.graph?.branches?.map((b) => b.goalKey)).toEqual([
      'mvar-conj-root',
      'mvar-conj-left',
      'mvar-conj-right',
    ]);
    expect(phase3Timeline.timeline.graph?.nodes[1]?.spawnedGoalKeys).toEqual([
      'mvar-conj-left',
      'mvar-conj-right',
    ]);
    expect(phase3Timeline.timeline.graph?.nodes[2]?.closedGoalKeys).toEqual(['mvar-conj-left']);
    expect(phase3Timeline.timeline.dependencies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'Nat.zero_add',
          kind: 'theorem',
          moduleName: 'Init.Data.Nat.Basic',
          origin: 'lean-lsp',
        }),
      ]),
    );

    const updated = await service.updateDocument(
      session1.id,
      'Phase0Demo/Basic.lean',
      'theorem broken : False := by -- unsolved',
      2,
    );
    expect(updated.diagnostics).toHaveLength(1);
    expect(updated.verification.status).toBe('failed_in_lean');

    const fixed = await service.updateDocument(
      session1.id,
      'Phase0Demo/Basic.lean',
      'theorem ok : True := by trivial',
      3,
    );
    expect(fixed.diagnostics).toHaveLength(0);
    expect(fixed.verification.status).toBe('verified_by_lean');

    await service.closeDocument(session1.id, 'Phase0Demo/Basic.lean');
    await new Promise((r) => setTimeout(r, 20));
    expect(tracker.releasedUris.some((u) => u.endsWith('Phase0Demo/Basic.lean'))).toBe(true);

    await service.stopSession(session1.id);

    // Verify clean reconnection
    const session2 = await service.startSession(demoProjectPath);
    expect(session2.id).not.toBe(session1.id);
    expect(session2.state).toBe('ready');
    await service.shutdownAll();
  });
});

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

    const timelineRes = await service.getProofTimeline(session1.id, 'Phase0Demo/Basic.lean', [
      { line: 4, character: 2, label: 'rw [Nat.add_zero]' },
      { line: 6, character: 2, label: 'done' },
    ]);
    expect(timelineRes.timeline.availability).toBe('available');
    expect(timelineRes.timeline.origin).toBe('lean-rpc');
    expect(timelineRes.timeline.steps).toHaveLength(2);
    expect(timelineRes.timeline.steps[0]?.step.goalsAfterCount).toBe(1);
    expect(timelineRes.timeline.steps[1]?.step.goalsAfterCount).toBe(0);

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

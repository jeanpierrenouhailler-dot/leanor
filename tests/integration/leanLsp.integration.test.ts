import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { detectLeanEnvironment, LocalLeanBridgeService, type BridgeConfig } from '@lvl/lean-bridge';

const env = await detectLeanEnvironment(4000);

describe.skipIf(!env.lean.installed)(
  'Real Lean 4 Engine Integration (requires installed lean binary)',
  () => {
    it('starts real Lean 4 LSP, compiles Basic.lean cleanly, and receives real error diagnostics on ControlledErrors.lean', async () => {
      const demoRoot = path.resolve(process.cwd(), 'lean/examples');
      const demoProjectPath = path.resolve(demoRoot, 'phase0-demo');
      const config: BridgeConfig = {
        host: '127.0.0.1',
        port: 0,
        allowedRoots: [demoRoot],
        allowedOrigins: [],
        maxConcurrentSessions: 2,
        commandTimeoutMs: 5000,
        lspRequestTimeoutMs: 20000,
        tokenTtlMs: 60000,
      };

      const service = new LocalLeanBridgeService({ config, demoProjectPath });
      const session = await service.startSession(demoProjectPath);

      try {
        const validResult = await service.openDocument(session.id, 'Phase0Demo/Basic.lean');
        expect(validResult.verification.status).toBe('verified_by_lean');

        const symbols = await service.getDocumentSymbols(session.id, 'Phase0Demo/Basic.lean');
        expect(symbols.declarations.some((d) => d.name.includes('implication_demo'))).toBe(true);

        const proof = await service.getProofInformation(session.id, 'Phase0Demo/Basic.lean', 10, 2);
        expect(proof.snapshot.availability).toBe('available');

        const timelineRes = await service.getProofTimeline(
          session.id,
          'Phase0Demo/Basic.lean',
          [
            { line: 10, character: 2, label: 'intro hP' },
            { line: 11, character: 2, label: 'intro hQ' },
            { line: 12, character: 2, label: 'exact hP' },
          ],
          'implication_demo',
        );
        expect(timelineRes.timeline.steps).toHaveLength(3);
        expect(['available', 'partial']).toContain(timelineRes.timeline.availability);
        expect(timelineRes.timeline.graph?.nodes).toHaveLength(3);

        const depTimelineRes = await service.getProofTimeline(
          session.id,
          'Phase0Demo/Basic.lean',
          [{ line: 17, character: 19, label: 'rw [Nat.zero_add]' }],
          'zero_add_demo',
        );
        expect(depTimelineRes.timeline.dependencies.some((d) => d.name.includes('zero_add'))).toBe(
          true,
        );

        const errResult = await service.openDocument(
          session.id,
          'Phase0Demo/ControlledErrors.lean',
        );
        expect(errResult.diagnostics.some((d) => d.severity === 'error')).toBe(true);
        expect(errResult.verification.status).toBe('failed_in_lean');
      } finally {
        await service.shutdownAll();
      }
    });
  },
);

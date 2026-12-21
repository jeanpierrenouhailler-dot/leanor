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
        // The toolchain of the project, whatever the default Lean of the machine is.
        expect(session.leanVersion).toMatch(/^Lean \(version 4\.14\.0,/);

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

    it('builds a faithful mvarId branch tree for a real branching proof and guards node labels (Phase 3)', async () => {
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
        await service.openDocument(session.id, 'Phase0Demo/Basic.lean');

        // and_intro_demo: constructor splits into two sibling goals (left: P,
        // right: Q), closed by successive `exact` tactics on lines 29 and 30.
        const timelineRes = await service.getProofTimeline(
          session.id,
          'Phase0Demo/Basic.lean',
          [
            { line: 28, character: 16, label: 'constructor' },
            { line: 29, character: 12, label: 'exact hP' },
            { line: 30, character: 11, label: 'exact hQ' },
          ],
          'and_intro_demo',
        );

        const graph = timelineRes.timeline.graph;
        expect(graph).not.toBeNull();
        expect(timelineRes.timeline.steps.map((s) => s.step.goalsAfterCount)).toEqual([2, 1, 0]);
        expect(graph?.nodes.map((n) => n.status)).toEqual(['branched', 'open', 'closed']);
        expect(graph?.maxBranchWidth).toBe(2);

        const branches = graph?.branches ?? [];
        expect(branches).toHaveLength(2);
        const left = branches.find((b) => b.userName === 'left');
        const right = branches.find((b) => b.userName === 'right');
        expect(left?.mvarId).toBeTruthy();
        expect(right?.mvarId).toBeTruthy();
        expect(left?.mvarId).not.toBe(right?.mvarId);
        expect(left?.targetTypeText).toBe('P');
        expect(right?.targetTypeText).toBe('Q');
        expect(left?.status).toBe('closed');
        expect(left?.closedAtStepIndex).toBe(1);
        expect(right?.status).toBe('closed');
        expect(right?.closedAtStepIndex).toBe(2);
        expect(right?.stepIndices).toEqual([0, 1]);

        // Resolved dependency carries its referencing steps and the real Lean
        // hover signature (zero_add_demo references Nat.zero_add once).
        const depRes = await service.getProofTimeline(
          session.id,
          'Phase0Demo/Basic.lean',
          [{ line: 17, character: 19, label: 'rw [Nat.zero_add]' }],
          'zero_add_demo',
        );
        const zeroAdd = depRes.timeline.dependencies.find((d) => d.name.includes('zero_add'));
        expect(zeroAdd?.availability).toBe('available');
        expect(zeroAdd?.stepIndices).toEqual([0]);
        expect(zeroAdd?.signatureText).toBeTruthy();

        // Label guard: a position on a doc-comment line must never leak the
        // comment prose into a graph node label.
        const guardRes = await service.getProofTimeline(
          session.id,
          'Phase0Demo/Basic.lean',
          [{ line: 25, character: 3 }],
          'doc-comment-guard',
        );
        for (const node of guardRes.timeline.graph?.nodes ?? []) {
          expect(node.label.startsWith('/-')).toBe(false);
          expect(node.label.startsWith('--')).toBe(false);
        }
      } finally {
        await service.shutdownAll();
      }
    });
  },
);

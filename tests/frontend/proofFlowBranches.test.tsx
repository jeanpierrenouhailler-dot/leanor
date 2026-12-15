// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { getDictionary } from '@lvl/i18n';
import { ProofFlowVisualizer, ProofTreeGraph } from '@lvl/visualizations';
import {
  computeStepContextDiff,
  deriveProofGraphFromTimeline,
  type Dependency,
  type Goal,
  type Hypothesis,
  type ProofSnapshot,
  type ProofTimeline,
  type ProofTimelineStep,
} from '@lvl/proof-model';

const t = getDictionary('fr');

function makeHypothesis(id: string, names: string[], typeText: string): Hypothesis {
  return {
    id,
    fvarId: id,
    names,
    typeText,
    typeNodes: null,
    valueText: null,
    isInstance: false,
    isHidden: false,
    origin: 'lean-lsp',
  };
}

function makeGoal(id: string, mvarId: string, userName: string, target: string): Goal {
  return {
    id,
    mvarId,
    userName,
    hypotheses: [makeHypothesis(`hyp-${id}`, ['hP'], 'P')],
    targetTypeText: target,
    targetTypeNodes: null,
    rawPrettyText: target,
    origin: 'lean-lsp',
  };
}

function makeSnapshot(line: number, goals: Goal[]): ProofSnapshot {
  return {
    id: `snap-${line}`,
    documentUri: 'file:///demo/Basic.lean',
    documentVersion: 1,
    position: { line, character: 0 },
    availability: 'available',
    goals,
    termGoalText: null,
    rawPlainGoal: null,
    errorMessage: null,
    origin: 'lean-rpc',
    capturedAt: new Date().toISOString(),
  };
}

function makeStepEntry(index: number, goals: Goal[]): ProofTimelineStep {
  const snapshot = makeSnapshot(index + 10, goals);
  return {
    step: {
      id: `step-${index}`,
      index,
      range: { start: { line: index + 10, character: 0 }, end: { line: index + 10, character: 9 } },
      tacticSource: `tactic-${index}`,
      goalsBeforeCount: null,
      goalsAfterCount: goals.length,
      availability: 'available',
      origin: 'lean-rpc',
    },
    snapshot,
    diff: computeStepContextDiff(null, snapshot),
  };
}

function makeTimeline(steps: ProofTimelineStep[], dependencies: Dependency[] = []): ProofTimeline {
  return {
    id: 'timeline-test',
    documentUri: 'file:///demo/Basic.lean',
    documentVersion: 1,
    theoremName: 'and_intro_demo',
    steps,
    dependencies,
    graph: deriveProofGraphFromTimeline(steps, 'lean-rpc'),
    availability: 'available',
    origin: 'lean-rpc',
    capturedAt: new Date().toISOString(),
  };
}

describe('ProofFlowVisualizer Phase 3 branch & dependency interactions', () => {
  afterEach(() => {
    cleanup();
  });

  const branchingSteps = [
    makeStepEntry(0, [
      makeGoal('g-left', '_uniq.229', 'left', 'P'),
      makeGoal('g-right', '_uniq.230', 'right', 'Q'),
    ]),
    makeStepEntry(1, [makeGoal('g-right-2', '_uniq.230', 'right', 'Q')]),
    makeStepEntry(2, []),
  ];

  it('shows only the selected branch goal with an explicit focus label', () => {
    const { container } = render(
      <ProofFlowVisualizer
        timeline={makeTimeline(branchingSteps)}
        leanConnected
        locale="fr"
        t={t}
      />,
    );

    // Switch to the tree view and select the `right` branch.
    fireEvent.click(screen.getByRole('tab', { name: t.visualizer.viewModeTree }));
    const rightBranch = screen
      .getAllByRole('button')
      .find((el) => el.textContent?.includes('right') && el.textContent?.includes('Q'));
    expect(rightBranch).toBeTruthy();
    fireEvent.click(rightBranch!);

    expect(screen.getByText(new RegExp(t.visualizer.branchFocusLabel))).toBeTruthy();
    // The focused goal stage shows the branch's own target (Q), not the other
    // branch's target. Tree chips legitimately list all branch targets.
    expect(container.textContent).toContain('But à démontrer⊢Q');
    expect(container.textContent).not.toContain('⊢P');
  });

  it('displays an explicit closed-branch banner once the branch goal is closed', async () => {
    const { container } = render(
      <ProofFlowVisualizer
        timeline={makeTimeline(branchingSteps)}
        leanConnected
        locale="fr"
        t={t}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: t.visualizer.viewModeTree }));
    const leftBranch = screen
      .getAllByRole('button')
      .find((el) => el.textContent?.includes('left') && el.textContent?.includes('P'));
    expect(leftBranch).toBeTruthy();
    fireEvent.click(leftBranch!);

    // Playback advances past the step where `left` was closed (step index 1).
    fireEvent.click(screen.getByRole('button', { name: t.visualizer.play }));
    await waitFor(() => expect(container.textContent).toContain(t.visualizer.branchClosedPrefix), {
      timeout: 4000,
    });
    expect(container.textContent).toContain('left');
  });

  it('renders dependency step chips, expandable Lean signatures and the explicit unresolved state', () => {
    const timeline = makeTimeline(branchingSteps, [
      {
        id: 'dep-1',
        name: 'Nat.zero_add',
        kind: 'theorem',
        moduleName: 'Init.Data.Nat.Basic',
        range: null,
        availability: 'available',
        origin: 'lean-lsp',
        stepIndices: [0, 1],
        signatureText: 'theorem Nat.zero_add (n : ℕ) : 0 + n = n',
      },
      {
        id: 'dep-unresolved-X-0',
        name: 'mysteryTok',
        kind: 'unknown',
        moduleName: null,
        range: null,
        availability: 'unavailable',
        origin: 'lean-lsp',
        stepIndices: [2],
        signatureText: null,
      },
    ]);
    const { container } = render(
      <ProofFlowVisualizer timeline={timeline} leanConnected locale="fr" t={t} />,
    );

    expect(container.textContent).toContain('S1, S2');
    expect(container.textContent).toContain(t.visualizer.unresolvedDependency);

    fireEvent.click(screen.getByText('Nat.zero_add'));
    expect(container.textContent).toContain('theorem Nat.zero_add (n : ℕ) : 0 + n = n');
    expect(container.textContent).toContain(t.visualizer.signatureLabel);
  });

  it('supports keyboard step navigation and ignores keystrokes inside inputs', () => {
    const { container } = render(
      <div>
        <input aria-label="dummy-input" />
        <ProofFlowVisualizer
          timeline={makeTimeline(branchingSteps)}
          leanConnected
          locale="fr"
          t={t}
        />
      </div>,
    );

    expect(container.textContent).toContain(`${t.visualizer.stepLabel} 1/3`);
    const region = screen.getByRole('region', { name: t.visualizer.title });
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(container.textContent).toContain(`${t.visualizer.stepLabel} 2/3`);
    fireEvent.keyDown(region, { key: 'End' });
    expect(container.textContent).toContain(`${t.visualizer.stepLabel} 3/3`);
    fireEvent.keyDown(region, { key: 'Home' });
    expect(container.textContent).toContain(`${t.visualizer.stepLabel} 1/3`);

    // Keystrokes inside an <input> must not trigger step changes
    fireEvent.keyDown(screen.getByLabelText('dummy-input'), { key: 'ArrowRight' });
    expect(container.textContent).toContain(`${t.visualizer.stepLabel} 1/3`);
  });

  it('supports tree zoom, parent branch collapse/expand, compact mode, and heuristic parent badge', () => {
    const heuristicTimeline = makeTimeline([
      makeStepEntry(0, [makeGoal('g-root', '', 'root', 'P ∧ Q')]),
      makeStepEntry(1, [makeGoal('g-l', '', 'left', 'P'), makeGoal('g-r', '', 'right', 'Q')]),
    ]);
    // Ensure heuristic branch (no mvarId, non-null parentGoalKey)
    const branches = heuristicTimeline.graph!.branches!.map((b, idx) =>
      idx === 0
        ? { ...b, mvarId: null }
        : { ...b, mvarId: null, parentGoalKey: heuristicTimeline.graph!.branches![0]!.goalKey },
    );
    const graphWithHeuristic = { ...heuristicTimeline.graph!, branches };

    const { container } = render(
      <ProofTreeGraph
        graph={graphWithHeuristic}
        activeStepIndex={0}
        onSelectStep={() => {}}
        t={t}
      />,
    );

    const treeRegion = screen.getByRole('region', { name: t.visualizer.viewModeTree });
    expect(treeRegion.getAttribute('data-zoom')).toBe('100');
    fireEvent.click(screen.getByRole('button', { name: t.visualizer.zoomIn }));
    expect(treeRegion.getAttribute('data-zoom')).toBe('125');
    fireEvent.click(screen.getByRole('button', { name: t.visualizer.zoomOut }));
    fireEvent.click(screen.getByRole('button', { name: t.visualizer.zoomOut }));
    expect(treeRegion.getAttribute('data-zoom')).toBe('75');
    fireEvent.click(screen.getByRole('button', { name: t.visualizer.zoomReset }));
    expect(treeRegion.getAttribute('data-zoom')).toBe('100');

    expect(container.textContent).toContain(t.visualizer.heuristicParentBadge);
    expect(screen.getByRole('button', { name: /^left/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^right/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: t.visualizer.collapseBranch }));
    expect(screen.queryByRole('button', { name: /^left/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^right/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: t.visualizer.expandBranch }));
    expect(screen.getByRole('button', { name: /^left/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^right/ })).toBeInTheDocument();

    const compactBtn = screen.getByRole('button', { name: t.visualizer.compactModeLabel });
    expect(compactBtn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(compactBtn);
    expect(compactBtn.getAttribute('aria-pressed')).toBe('true');
  });
});

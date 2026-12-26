import React, { useMemo, useRef, useState } from 'react';
import type { TranslationDictionary } from '@lvl/i18n';
import {
  buildPipeline,
  chronology,
  dependencyOverview,
  goalEvolution,
  inSession,
  projectSummary,
  stagesUnderAnalysis,
  tacticStatistics,
  verdictOf,
  type AnalysisEvent,
  type DocumentDeclaration,
  type DocumentRange,
  type FlowStage,
  type GraphTarget,
  type PipelineStepId,
  type ValidationFlow,
} from '@lvl/proof-model';
import {
  CockpitExportMenu,
  DependencyChart,
  EventTimeline,
  GoalChart,
  PipelineChart,
  SummaryPanel,
  TacticChart,
  VerdictCard,
} from '@lvl/visualizations';
import { buildDeclarationExport } from '../cockpitReport';
import type { DependencyPhase } from '../useFlowDependencies';
import type { ProjectGraphState } from '../useProjectGraph';

export interface ProofCockpitProps {
  flow: ValidationFlow | null;
  /** Stages to show when Lean never reached the declaration (header failure). */
  headerStages: FlowStage[] | null;
  /** Lean is still checking the file. */
  isElaborating: boolean;
  targetName: string | null;
  projectName: string | null;
  relativePath: string | null;
  declarations: DocumentDeclaration[];
  projectGraph: ProjectGraphState;
  fileGraph: ProjectGraphState;
  dependencyPhase: DependencyPhase;
  onAnalyse: () => void;
  onCancel: () => void;
  journal: AnalysisEvent[];
  /** This run of the application: the journal may hold events of earlier ones. */
  session?: string | null;
  /** Forgets the kept history of this declaration. */
  onClearJournal?: () => void;
  locale: 'fr' | 'en';
  /** Shows an element in the detailed map of the declaration. */
  onShowNode: (nodeId: string) => void;
  /** Opens the workbench (editor, proof tree, proof timeline) at a place. */
  onOpenWorkbench: (range: DocumentRange) => void;
  onOpenTarget: (target: GraphTarget) => void;
  t: TranslationDictionary;
}

const at = (position: DocumentRange['start']): DocumentRange => ({
  start: position,
  end: { ...position, character: position.character + 1 },
});

/** Proof Analytics: verdict, pipeline, goals, tactics, dependencies, chronology, figures. */
export const ProofCockpit: React.FC<ProofCockpitProps> = ({
  flow,
  headerStages,
  isElaborating,
  targetName,
  projectName,
  relativePath,
  declarations,
  projectGraph,
  fileGraph,
  dependencyPhase,
  onAnalyse,
  onCancel,
  journal,
  session = null,
  onClearJournal,
  locale,
  onShowNode,
  onOpenWorkbench,
  onOpenTarget,
  t,
}) => {
  const tt = { cockpit: t.cockpit, flow: t.flow };
  const [stageId, setStageId] = useState<PipelineStepId | null>(null);
  const [stepId, setStepId] = useState<string | null>(null);
  const [dependencyId, setDependencyId] = useState<string | null>(null);
  const [eventId, setEventId] = useState<string | null>(null);
  const pipelineRef = useRef<HTMLDivElement>(null);
  const goalsRef = useRef<HTMLDivElement>(null);

  const isCurrent = flow?.freshness === 'current';
  const isAnalysing = dependencyPhase === 'running';
  // The last analysis of this version was stopped before it answered.
  const lastAnalysis = [...journal]
    .reverse()
    .find(
      (event) =>
        inSession(event, session) &&
        event.kind.startsWith('analysis-') &&
        event.documentVersion === flow?.documentVersion,
    );
  const analysisCancelled =
    !flow?.dependencies &&
    lastAnalysis?.kind === 'analysis-cancelled' &&
    dependencyPhase !== 'running';

  const steps = useMemo(
    () =>
      buildPipeline({
        stages:
          headerStages ??
          (flow ? (isAnalysing ? stagesUnderAnalysis(flow.stages) : flow.stages) : []),
        flow: headerStages ? null : flow,
        analysis: dependencyPhase,
        analysisCancelled,
      }),
    [analysisCancelled, dependencyPhase, flow, headerStages, isAnalysing],
  );
  const verdict = useMemo(
    () =>
      isElaborating && !headerStages && flow?.elaboration !== 'failed'
        ? {
            ...verdictOf(flow),
            verdict: flow?.freshness === 'stale' ? ('stale' as const) : ('in-progress' as const),
          }
        : verdictOf(flow, { headerFailed: Boolean(headerStages) }),
    [flow, headerStages, isElaborating],
  );
  const goals = useMemo(() => goalEvolution(flow), [flow]);
  const tactics = useMemo(() => tacticStatistics(flow), [flow]);
  const dependencies = useMemo(() => dependencyOverview(flow), [flow]);
  const events = useMemo(() => chronology(journal, flow, session), [flow, journal, session]);
  const indicators = useMemo(
    () =>
      projectSummary({
        relativePath,
        declarations: relativePath ? declarations : null,
        projectGraph: projectGraph.graph,
        fileGraph: fileGraph.graph,
        flow,
      }),
    [declarations, fileGraph.graph, flow, projectGraph.graph, relativePath],
  );

  const canAnalyse = Boolean(flow && isCurrent && dependencyPhase === 'idle');
  const showInCode = isCurrent ? onOpenWorkbench : undefined;

  const exportFile = buildDeclarationExport(
    {
      project: projectName,
      file: relativePath,
      declaration: targetName,
      flow,
      verdict,
      pipeline: steps,
      goals,
      tactics,
      dependencies,
      events,
      indicators,
      session,
    },
    t,
    locale,
  );

  return (
    <div className="space-y-4" data-cockpit>
      <div className="flex justify-end">
        <CockpitExportMenu build={exportFile} t={tt} />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(18rem,22rem)_minmax(0,1fr)]">
        <VerdictCard
          summary={verdict}
          name={targetName}
          onShowNode={flow ? onShowNode : undefined}
          t={tt}
        />
        <div ref={pipelineRef}>
          <PipelineChart
            steps={steps}
            selectedId={stageId}
            onSelect={setStageId}
            onShowInCode={showInCode ? (position) => showInCode(at(position)) : undefined}
            isLive={isElaborating || isAnalysing}
            onAnalyse={canAnalyse ? onAnalyse : undefined}
            onCancel={isAnalysing ? onCancel : undefined}
            notice={
              verdict.verdict === 'failed' && !steps.some((step) => step.state === 'failed')
                ? t.cockpit.pipeline.errorsUnlocated
                : undefined
            }
            t={tt}
          />
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div ref={goalsRef} className="min-w-0">
          <GoalChart
            evolution={goals}
            selectedStepId={stepId}
            onSelectStep={setStepId}
            onShowNode={flow ? onShowNode : undefined}
            onOpenWorkbench={isCurrent ? onOpenWorkbench : undefined}
            t={tt}
          />
        </div>
        <TacticChart
          stats={tactics}
          selectedStepId={stepId}
          onSelectStep={(id) => {
            setStepId(id);
            goalsRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
          }}
          t={tt}
        />
      </div>

      <DependencyChart
        overview={dependencies}
        name={targetName ?? ''}
        selectedNodeId={dependencyId}
        onSelect={setDependencyId}
        onShowNode={flow ? onShowNode : undefined}
        onShowInCode={showInCode}
        onOpenDeclaration={(name) => {
          const match =
            declarations.find((declaration) => declaration.name === name) ??
            declarations.find((declaration) => name.endsWith(`.${declaration.name}`));
          if (match && relativePath) {
            onOpenTarget({ relativePath, declaration: { name: match.name, occurrence: 0 } });
          }
        }}
        onAnalyse={canAnalyse ? onAnalyse : undefined}
        isAnalysing={isAnalysing}
        t={tt}
      />

      <EventTimeline
        events={events}
        selectedId={eventId}
        locale={locale}
        session={session}
        onClear={journal.length > 0 ? onClearJournal : undefined}
        onSelect={(event) => {
          setEventId(event.id);
          if (event.stageId) {
            setStageId(event.stageId === 'diagnostics' ? null : event.stageId);
            pipelineRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
          } else if (event.nodeId) {
            if (goals.points.some((point) => point.stepId === event.nodeId)) {
              setStepId(event.nodeId);
              goalsRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
            } else {
              onShowNode(event.nodeId);
            }
          }
        }}
        t={tt}
      />

      <SummaryPanel
        indicators={indicators}
        subjects={{ project: projectName, file: relativePath, declaration: targetName }}
        actions={{
          project: {
            label:
              projectGraph.phase === 'running'
                ? t.cockpit.summary.loading
                : t.cockpit.summary.loadProject,
            onClick: projectGraph.load,
            disabled: projectGraph.phase === 'running' || projectGraph.phase === 'unavailable',
          },
          file: {
            label:
              fileGraph.phase === 'running'
                ? t.cockpit.summary.loading
                : t.cockpit.summary.loadFile,
            onClick: fileGraph.load,
            disabled: fileGraph.phase === 'running' || fileGraph.phase === 'unavailable',
          },
          declaration: canAnalyse
            ? { label: t.cockpit.pipeline.analyse, onClick: onAnalyse }
            : undefined,
        }}
        onOpen={onOpenTarget}
        onShowNode={onShowNode}
        t={{ cockpit: t.cockpit }}
      />
    </div>
  );
};

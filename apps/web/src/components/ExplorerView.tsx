import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  FileText,
  FolderTree,
  LayoutDashboard,
  Network,
  RefreshCw,
} from 'lucide-react';
import type { TranslationDictionary } from '@lvl/i18n';
import {
  aiFocusOf,
  buildFlowAiRequest,
  earlierVersions,
  headerFailureStages,
  initialCollapsedDependencies,
  isProvableDeclaration,
  recordVersion,
  stagesUnderAnalysis,
  type AnalysisEvent,
  type Diagnostic,
  type Document,
  type DocumentDeclaration,
  type DocumentRange,
  type Explanation,
  type FlowAiRequest,
  type GraphTarget,
  type Project,
  type ProjectCockpit as ProjectCockpitData,
  type ProjectGraph,
  type ValidationFlow,
} from '@lvl/proof-model';
import { Button, EmptyState, InfoTip, StatusLabel, type StatusTone } from '@lvl/ui';
import {
  CockpitExportMenu,
  FlowLegend,
  ProjectOverview,
  initialCollapsedNodes,
  StageBand,
  ValidationFlowMap,
  VersionComparison,
  type DisclosureLevel,
  type FlowSelection,
  type FlowViewport,
} from '@lvl/visualizations';
import { buildProjectExport } from '../cockpitReport';
import type { DependencyPhase } from '../useFlowDependencies';
import type { ProjectGraphState } from '../useProjectGraph';
import type { FlowTarget } from '../useValidationFlow';
import { useDisclosureLevel } from '../useDisclosureLevel';
import { clearVersions, loadVersions, mergeVersions, saveVersions } from '../versionHistory';
import { DependencyBar } from './DependencyBar';
import { DisclosureLevelSwitch } from './DisclosureLevelSwitch';
import { FlowAiExplanation, isOutdated, type StoredFlowExplanation } from './FlowAiExplanation';
import { GraphBar } from './GraphBar';
import { ProofCockpit } from './ProofCockpit';
import { SourcePanel } from './SourcePanel';

export type ExplorerSyncState = keyof TranslationDictionary['flow']['sync'];

/** The graphical cockpit, or the detailed maps level by level. */
export type ExplorerPresentation = 'cockpit' | 'maps';

/** From the widest map to the closest one. */
export type ExplorerLevel = ProjectGraph['scope'] | 'element';
const LEVELS: ExplorerLevel[] = ['project', 'file', 'element'];

/** Reading position on one map, kept across edits and page changes. */
export interface ExplorerMapView {
  viewport: FlowViewport | null;
  collapsed: ReadonlySet<string> | null;
  selection: FlowSelection | null;
  /** The dependency groups were folded once; the reader decides from then on. */
  groupsFolded?: boolean;
  /** Versions of the declaration Lean finished with, kept ones included. */
  versions?: readonly ValidationFlow[];
  /** AI explanations of its elements, by node id. */
  explanations?: Readonly<Record<string, StoredFlowExplanation>>;
}

/** The AI assistant as the page sees it; the app owns the bridge. */
export interface ExplorerAiAssistant {
  configured: boolean;
  model: string | null;
  language: 'fr' | 'en';
  explain: (request: FlowAiRequest) => Promise<Explanation>;
}

export interface ExplorerViewProps {
  project: Project | null;
  activeDocument: Document | null;
  editorContent: string;
  diagnostics: Diagnostic[];
  declarations: DocumentDeclaration[];
  target: FlowTarget | null;
  flow: ValidationFlow | null;
  level: ExplorerLevel;
  onChangeLevel: (level: ExplorerLevel) => void;
  presentation: ExplorerPresentation;
  onChangePresentation: (presentation: ExplorerPresentation) => void;
  /** What the application saw happen for the chosen declaration. */
  journal: AnalysisEvent[];
  /** This run of the application; the journal may hold events of earlier runs. */
  journalSession?: string | null;
  onClearJournal?: () => void;
  /** The project seen as a whole, for the project scope of the cockpit. */
  projectCockpit?: ProjectCockpitData | null;
  onForgetObservations?: () => void;
  locale: 'fr' | 'en';
  projectGraph: ProjectGraphState;
  fileGraph: ProjectGraphState;
  syncState: ExplorerSyncState;
  dependencyPhase: DependencyPhase;
  dependencyErrorCode: string | null;
  onAnalyseDependencies: () => void;
  onCancelDependencies: () => void;
  syncError: string | null;
  connectionError: string | null;
  bridgeLost: boolean;
  hasSession: boolean;
  canConnect: boolean;
  /** Mutable store owned by the app: the page unmounts when leaving it. */
  mapViews: Map<string, ExplorerMapView>;
  onOpenDemoProject: () => void;
  onConnectLean: () => void;
  onSelectFile: (relativePath: string) => void;
  onSelectTarget: (target: FlowTarget) => void;
  onRefresh: () => void;
  onChangeContent: (content: string) => void;
  onOpenWorkbench: (range: DocumentRange) => void;
  ai: ExplorerAiAssistant;
  t: TranslationDictionary;
}

const SYNC_TONES: Record<ExplorerSyncState, StatusTone> = {
  'no-bridge': 'error',
  'no-session': 'neutral',
  'no-target': 'neutral',
  unsynced: 'warning',
  syncing: 'pending',
  loading: 'pending',
  elaborating: 'pending',
  ready: 'success',
  'file-missing': 'error',
  'declaration-missing': 'warning',
  'header-failed': 'error',
  error: 'error',
};

interface TargetOption extends FlowTarget {
  key: string;
  declaration: DocumentDeclaration;
}

export function listTargets(
  declarations: DocumentDeclaration[],
  relativePath: string,
): TargetOption[] {
  const seen = new Map<string, number>();
  return declarations.map((declaration) => {
    const occurrence = seen.get(declaration.name) ?? 0;
    seen.set(declaration.name, occurrence + 1);
    return {
      key: `${occurrence}:${declaration.name}`,
      relativePath,
      name: declaration.name,
      occurrence,
      declaration,
    };
  });
}

const NOTHING_COLLAPSED: ReadonlySet<string> = new Set();

const ALERT_CLASS =
  'rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-sm text-red-800 dark:text-red-200 break-words';

const selectClass =
  'w-full min-w-0 h-9 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-60';

/** Map of one declaration with its own reading state. Remounted per target. */
const TargetMap: React.FC<
  Pick<
    ExplorerViewProps,
    | 'activeDocument'
    | 'editorContent'
    | 'diagnostics'
    | 'mapViews'
    | 'onChangeContent'
    | 'onOpenWorkbench'
    | 'ai'
    | 't'
  > & {
    flow: ValidationFlow;
    viewKey: string;
    isAnalysing: boolean;
    /** False when the page shows those of the whole file instead. */
    showStages: boolean;
    detailLevel: DisclosureLevel;
  }
> = ({
  flow,
  viewKey,
  isAnalysing,
  showStages,
  detailLevel,
  activeDocument,
  editorContent,
  diagnostics,
  mapViews,
  onChangeContent,
  onOpenWorkbench,
  ai,
  t,
}) => {
  const [initial] = useState<ExplorerMapView>(
    () => mapViews.get(viewKey) ?? { viewport: null, collapsed: null, selection: null },
  );
  const [explanations, setExplanations] = useState(initial.explanations ?? {});
  const [aiBusy, setAiBusy] = useState<ReadonlySet<string>>(new Set());
  const [aiErrors, setAiErrors] = useState<Readonly<Record<string, string>>>({});
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  const [selection, setSelection] = useState(initial.selection);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(
    () => initial.collapsed ?? new Set(initialCollapsedNodes(flow)),
  );
  const [groupsFolded, setGroupsFolded] = useState(initial.groupsFolded ?? false);
  const [revealRequest, setRevealRequest] = useState(0);
  /** Place of a message of Lean, shown until another element is chosen. */
  const [messageRange, setMessageRange] = useState<(DocumentRange & { version: number }) | null>(
    null,
  );
  const save = (change: Partial<ExplorerMapView>) =>
    mapViews.set(viewKey, {
      ...(mapViews.get(viewKey) ?? { viewport: null, collapsed, selection }),
      ...change,
    });
  // Adjusted while rendering, so that the hundreds of constants are never drawn.
  if (Boolean(flow.dependencies) !== groupsFolded) {
    setGroupsFolded(!groupsFolded);
    if (flow.dependencies) {
      const next = new Set([...collapsed, ...initialCollapsedDependencies(flow)]);
      setCollapsed(next);
      save({ collapsed: next, groupsFolded: true });
    } else {
      save({ groupsFolded: false });
    }
  }
  const [saveViewport] = useState(() => (viewport: FlowViewport) => save({ viewport }));
  const [versions, setVersions] = useState(initial.versions ?? []);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [isKept, setIsKept] = useState(true);
  useEffect(() => {
    let isActive = true;
    void loadVersions(viewKey).then((kept) => {
      if (isActive) {
        setVersions((session) => mergeVersions(kept, session));
        setHistoryLoaded(true);
      }
    });
    return () => {
      isActive = false;
    };
  }, [viewKey]);
  useEffect(() => {
    // Not before reading what is kept, which this would replace.
    if (historyLoaded && versions.length > 0) {
      void saveVersions(viewKey, versions).then((saved) => {
        if (mounted.current) {
          setIsKept(saved);
        }
      });
    }
  }, [historyLoaded, versions, viewKey]);
  const forget = (all: boolean) => {
    void clearVersions(all ? null : viewKey).then((cleared) => {
      if (!cleared && isKept) {
        // Still stored: they stay on screen rather than seem forgotten.
        return;
      }
      if (all) {
        mapViews.forEach((view, key) => mapViews.set(key, { ...view, versions: undefined }));
      }
      save({ versions: [] });
      if (mounted.current) {
        // The displayed version is recorded again: it is the current one.
        setVersions([]);
      }
    });
  };
  const nextVersions = recordVersion(versions, flow);
  if (nextVersions !== versions) {
    setVersions(nextVersions);
    save({ versions: nextVersions });
  }

  const explain = async (nodeId: string) => {
    const request = buildFlowAiRequest(flow, nodeId, ai.language);
    const node = flow.nodes.find((candidate) => candidate.id === nodeId);
    if (!request || !node || aiBusy.has(nodeId)) {
      return;
    }
    setAiBusy((busy) => new Set(busy).add(nodeId));
    setAiErrors(({ [nodeId]: _, ...rest }) => rest);
    let stored: StoredFlowExplanation | null = null;
    let errorCode: string | null = null;
    try {
      const explanation = await ai.explain(request);
      stored = {
        explanation,
        documentVersion: node.documentVersion,
        code: node.code,
        model: ai.model,
      };
    } catch (error) {
      errorCode = (error as { code?: unknown }).code?.toString() ?? 'other';
    }
    // Kept for the session even when the page was left meanwhile.
    const saved = mapViews.get(viewKey)?.explanations ?? {};
    if (stored) {
      save({ explanations: { ...saved, [nodeId]: stored } });
    }
    if (!mounted.current) {
      return;
    }
    setAiBusy((busy) => {
      const next = new Set(busy);
      next.delete(nodeId);
      return next;
    });
    if (stored) {
      setExplanations((current) => ({ ...current, [nodeId]: stored! }));
    } else {
      setAiErrors((current) => ({ ...current, [nodeId]: errorCode! }));
    }
  };

  const select = (next: FlowSelection | null) => {
    setMessageRange(null);
    setSelection(next);
    save({ selection: next });
  };
  const selectedNode =
    selection?.type === 'node' ? flow.nodes.find((node) => node.id === selection.id) : undefined;
  // Positions of an outdated map may point anywhere in the edited text.
  const isCurrent = flow.freshness === 'current';
  const shownMessage = messageRange?.version === flow.documentVersion ? messageRange : null;
  const highlight = isCurrent ? (shownMessage ?? selectedNode?.range ?? null) : null;

  return (
    <>
      {showStages ? (
        <StageBand
          stages={isAnalysing ? stagesUnderAnalysis(flow.stages) : flow.stages}
          onShowInCode={
            isCurrent
              ? (start) => {
                  setMessageRange({
                    start,
                    end: { ...start, character: start.character + 1 },
                    version: flow.documentVersion,
                  });
                  setRevealRequest((count) => count + 1);
                }
              : undefined
          }
          level={detailLevel}
          t={t.flow}
        />
      ) : null}
      <ValidationFlowMap
        flow={flow}
        selection={selection}
        onSelect={select}
        collapsed={collapsed}
        onCollapsedChange={(next) => {
          setCollapsed(next);
          save({ collapsed: next });
        }}
        initialViewport={initial.viewport}
        onViewportChange={saveViewport}
        onShowInCode={() => {
          setMessageRange(null);
          setRevealRequest((count) => count + 1);
        }}
        onOpenWorkbench={onOpenWorkbench}
        level={detailLevel}
        nodeExtra={(node) =>
          aiFocusOf(node, flow) ? (
            <FlowAiExplanation
              node={node}
              canExplain={isCurrent && flow.elaboration === 'complete'}
              configured={ai.configured}
              model={ai.model}
              stored={explanations[node.id] ?? null}
              isBusy={aiBusy.has(node.id)}
              errorCode={aiErrors[node.id] ?? null}
              onExplain={() => void explain(node.id)}
              t={t.flow}
            />
          ) : null
        }
        explanations={flow.nodes.flatMap((node) => {
          const stored = explanations[node.id];
          return stored
            ? [
                {
                  nodeId: node.id,
                  text: stored.explanation.body,
                  model: stored.model,
                  forEarlierVersion: isOutdated(stored, node),
                },
              ]
            : [];
        })}
        t={t.flow}
      />
      <VersionComparison
        versions={earlierVersions(versions, flow)}
        current={isCurrent && flow.elaboration === 'complete' ? flow : null}
        onSelectNode={(id) => select({ type: 'node', id })}
        isKept={isKept}
        onForget={forget}
        t={t.flow}
      />
      <SourcePanel
        content={editorContent}
        fileName={flow.relativePath}
        unsaved={activeDocument?.isDirty ?? false}
        highlight={highlight}
        revealRequest={revealRequest}
        diagnostics={flow.freshness === 'current' ? diagnostics : []}
        onChange={onChangeContent}
        t={t.flow}
      />
    </>
  );
};

/** Map of the project or of one file. Remounted per subject. */
const GraphMap: React.FC<
  Pick<
    ExplorerViewProps,
    | 'activeDocument'
    | 'editorContent'
    | 'diagnostics'
    | 'mapViews'
    | 'onChangeContent'
    | 'onOpenWorkbench'
    | 't'
  > & {
    graph: ProjectGraph;
    viewKey: string;
    detailLevel: DisclosureLevel;
    onOpen: (target: GraphTarget) => void;
  }
> = ({
  graph,
  viewKey,
  detailLevel,
  activeDocument,
  editorContent,
  diagnostics,
  mapViews,
  onChangeContent,
  onOpenWorkbench,
  onOpen,
  t,
}) => {
  const [initial] = useState<ExplorerMapView>(
    () => mapViews.get(viewKey) ?? { viewport: null, collapsed: null, selection: null },
  );
  const [selection, setSelection] = useState(initial.selection);
  const [revealRequest, setRevealRequest] = useState(0);
  const save = (change: Partial<ExplorerMapView>) =>
    mapViews.set(viewKey, { ...(mapViews.get(viewKey) ?? initial), ...change });
  const [saveViewport] = useState(() => (viewport: FlowViewport) => save({ viewport }));
  const isCurrent = graph.freshness === 'current';
  const selectedNode =
    selection?.type === 'node' ? graph.nodes.find((node) => node.id === selection.id) : undefined;

  return (
    <>
      <ValidationFlowMap
        flow={graph}
        selection={selection}
        onSelect={(next) => {
          setSelection(next);
          save({ selection: next });
        }}
        collapsed={NOTHING_COLLAPSED}
        onCollapsedChange={() => undefined}
        initialViewport={initial.viewport}
        onViewportChange={saveViewport}
        onShowInCode={() => setRevealRequest((count) => count + 1)}
        onOpenWorkbench={onOpenWorkbench}
        onOpenNode={(node) => onOpen(graph.targets[node.id]!)}
        level={detailLevel}
        t={t.flow}
      />
      {graph.scope === 'file' ? (
        <SourcePanel
          content={editorContent}
          fileName={graph.relativePath ?? ''}
          unsaved={activeDocument?.isDirty ?? false}
          highlight={isCurrent ? (selectedNode?.range ?? null) : null}
          revealRequest={revealRequest}
          diagnostics={isCurrent ? diagnostics : []}
          onChange={onChangeContent}
          t={t.flow}
        />
      ) : null}
    </>
  );
};

export const ExplorerView: React.FC<ExplorerViewProps> = ({
  project,
  activeDocument,
  editorContent,
  diagnostics,
  declarations,
  target,
  flow: elementFlow,
  level: mapLevel,
  onChangeLevel,
  presentation,
  onChangePresentation,
  journal,
  journalSession = null,
  onClearJournal,
  projectCockpit = null,
  onForgetObservations,
  locale,
  projectGraph,
  fileGraph,
  syncState,
  dependencyPhase,
  dependencyErrorCode,
  onAnalyseDependencies,
  onCancelDependencies,
  syncError,
  connectionError,
  bridgeLost,
  hasSession,
  canConnect,
  mapViews,
  onOpenDemoProject,
  onConnectLean,
  onSelectFile,
  onSelectTarget,
  onRefresh,
  onChangeContent,
  onOpenWorkbench,
  ai,
  t,
}) => {
  const f = t.flow;
  const isCockpit = presentation === 'cockpit';
  const [cockpitScope, setCockpitScope] = useState<'declaration' | 'project'>('declaration');
  const isProjectCockpit = isCockpit && cockpitScope === 'project';
  // The cockpit is about one declaration: it reads the maps of every level.
  const level: ExplorerLevel = isCockpit ? 'element' : mapLevel;
  const [detailLevel, setDetailLevel] = useDisclosureLevel();
  const relativePath = activeDocument?.relativePath ?? '';
  const options = useMemo(
    () => listTargets(declarations, relativePath),
    [declarations, relativePath],
  );
  const provable = options.filter((option) => isProvableDeclaration(option.declaration));
  const others = options.filter((option) => !isProvableDeclaration(option.declaration));
  const targetKey = target ? `${target.occurrence}:${target.name}` : '';
  const leanFiles = project?.files.filter((file) => file.extension === '.lean') ?? [];
  const flow = level === 'element' ? elementFlow : null;
  const graphState = level === 'project' ? projectGraph : level === 'file' ? fileGraph : null;
  const openTarget = ({ relativePath: file, declaration }: GraphTarget) => {
    if (file !== relativePath) {
      onSelectFile(file);
    }
    if (declaration) {
      onSelectTarget({ relativePath: file, ...declaration });
    }
    if (!isCockpit || !declaration) {
      onChangePresentation('maps');
      onChangeLevel(declaration ? 'element' : 'file');
    }
  };
  const targetViewKey = target ? `${project?.rootPath}:${target.relativePath}:${targetKey}` : null;
  /** Opens the detailed map of the declaration on one of its elements. */
  const showInMap = (nodeId: string) => {
    if (targetViewKey) {
      const view = mapViews.get(targetViewKey);
      mapViews.set(targetViewKey, {
        viewport: null,
        collapsed: null,
        ...view,
        selection: { type: 'node', id: nodeId },
      });
    }
    onChangePresentation('maps');
    onChangeLevel('element');
    // The map replaces the cockpit: bring its top into sight.
    requestAnimationFrame(() =>
      document
        .querySelector('[data-tour="explorer-map"]')
        ?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }),
    );
  };
  const root = flow?.nodes.find((node) => node.id === flow.rootNodeId);

  const optionElement = (option: TargetOption) => (
    <option key={option.key} value={option.key}>
      {option.name}
      {isProvableDeclaration(option.declaration) || !option.declaration.keyword
        ? ''
        : ` (${option.declaration.keyword})`}
      {option.occurrence > 0 ? ` (${option.occurrence + 1})` : ''}
      {` — l. ${option.declaration.selectionRange.start.line + 1}`}
    </option>
  );

  return (
    <main className="max-w-[1600px] mx-auto px-4 sm:px-6 py-5 space-y-4">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <div className="min-w-0 mr-auto" data-tour="explorer-header">
          <div className="flex items-center gap-1.5">
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{f.title}</h1>
            <InfoTip text={f.tip} side="bottom" />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">{f.subtitle}</p>
          {project ? (
            <div
              role="group"
              aria-label={t.cockpit.views.label}
              className="mt-2 inline-flex rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-0.5"
              data-tour="explorer-presentation"
            >
              {(['cockpit', 'maps'] as const).map((item) => {
                const Icon = item === 'cockpit' ? LayoutDashboard : Network;
                const isOn = item === presentation;
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={isOn}
                    data-tour={item === 'cockpit' ? 'video-cockpit-view' : undefined}
                    title={
                      item === 'cockpit' ? t.cockpit.views.cockpitHint : t.cockpit.views.mapsHint
                    }
                    onClick={() => onChangePresentation(item)}
                    className={`inline-flex items-center gap-1.5 min-h-8 rounded-md px-3 py-1 text-sm font-medium cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${
                      isOn
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    {item === 'cockpit' ? t.cockpit.views.cockpit : t.cockpit.views.maps}
                  </button>
                );
              })}
            </div>
          ) : null}
          {project && isCockpit ? (
            <div
              role="group"
              aria-label={t.cockpit.scopeSwitch.label}
              className="mt-2 ml-2 inline-flex rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-0.5 align-top"
              data-cockpit-scope
            >
              {(['declaration', 'project'] as const).map((item) => {
                const Icon = item === 'declaration' ? FileText : FolderTree;
                const isOn = item === cockpitScope;
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={isOn}
                    data-scope={item}
                    onClick={() => setCockpitScope(item)}
                    className={`inline-flex items-center gap-1.5 min-h-8 rounded-md px-3 py-1 text-sm font-medium cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${
                      isOn
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    {t.cockpit.scopeSwitch[item]}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
        {project && level !== 'project' && !isProjectCockpit ? (
          <>
            <label className="w-full sm:w-64 xl:w-72 text-xs font-medium text-slate-700 dark:text-slate-300">
              {f.file}
              <select
                className={selectClass}
                value={leanFiles.some((x) => x.relativePath === relativePath) ? relativePath : ''}
                onChange={(event) => onSelectFile(event.target.value)}
              >
                <option value="" disabled>
                  {f.chooseFile}
                </option>
                {leanFiles.map((file) => (
                  <option key={file.relativePath} value={file.relativePath}>
                    {file.relativePath}
                  </option>
                ))}
              </select>
            </label>
            {level === 'element' ? (
              <label className="w-full sm:w-72 xl:w-80 2xl:w-96 text-xs font-medium text-slate-700 dark:text-slate-300">
                {f.element}
                <select
                  className={selectClass}
                  value={targetKey}
                  disabled={options.length === 0 && !target}
                  onChange={(event) => {
                    const option = options.find((item) => item.key === event.target.value);
                    if (option) {
                      onSelectTarget({
                        relativePath: option.relativePath,
                        name: option.name,
                        occurrence: option.occurrence,
                      });
                    }
                  }}
                >
                  {target && options.some((option) => option.key === targetKey) ? null : (
                    <option value={targetKey} disabled>
                      {target ? `${target.name} (?)` : f.chooseElement}
                    </option>
                  )}
                  {provable.length > 0 ? (
                    <optgroup label={f.provableGroup}>{provable.map(optionElement)}</optgroup>
                  ) : null}
                  {others.length > 0 ? (
                    <optgroup label={f.otherGroup}>{others.map(optionElement)}</optgroup>
                  ) : null}
                </select>
              </label>
            ) : null}
          </>
        ) : null}
        {isProjectCockpit ? null : (
          <div
            className="flex items-center gap-2 min-h-9"
            role="status"
            aria-live="polite"
            data-tour="explorer-status"
          >
            <StatusLabel tone={SYNC_TONES[syncState]} label={f.sync[syncState]} />
          </div>
        )}
        {project && hasSession && level === 'element' && !isProjectCockpit ? (
          <Button size="sm" onClick={onRefresh}>
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            {f.refresh}
          </Button>
        ) : null}
      </div>

      {project && !isCockpit ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <nav aria-label={f.levels.label} data-tour="explorer-levels">
            <ol className="flex flex-wrap items-center gap-1 text-sm">
              {LEVELS.map((item, index) => {
                const detail =
                  item === 'project'
                    ? project.name
                    : item === 'file'
                      ? relativePath
                      : (target?.name ?? '');
                return (
                  <li key={item} className="flex items-center gap-1 min-w-0">
                    {index > 0 ? (
                      <ChevronRight
                        className="w-4 h-4 shrink-0 text-slate-500"
                        aria-hidden="true"
                      />
                    ) : null}
                    <button
                      type="button"
                      aria-current={item === level ? 'page' : undefined}
                      onClick={() => onChangeLevel(item)}
                      className={`min-w-0 min-h-9 rounded-md px-2.5 py-1 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${
                        item === level
                          ? 'bg-blue-100 dark:bg-blue-950 font-semibold text-blue-900 dark:text-blue-100'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {f.levels[item]}
                      {detail ? (
                        <span className="block max-w-56 truncate font-mono text-xs font-normal">
                          {detail}
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
          {hasSession ? (
            <div data-tour="explorer-detail">
              <DisclosureLevelSwitch level={detailLevel} onChange={setDetailLevel} t={t} />
            </div>
          ) : null}
        </div>
      ) : null}

      {bridgeLost ? (
        <p role="alert" className={ALERT_CLASS}>
          {f.bridgeLost}
        </p>
      ) : null}
      {!syncError && connectionError ? (
        <p role="alert" className={ALERT_CLASS}>
          {connectionError}
        </p>
      ) : null}
      {syncError ? (
        <p role="alert" className={ALERT_CLASS}>
          {f.sync.error} : {syncError}
        </p>
      ) : null}
      {(flow ?? graphState?.graph)?.freshness === 'stale' ? (
        <p
          role="note"
          className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 text-sm text-amber-900 dark:text-amber-200"
        >
          {f.staleBanner}
        </p>
      ) : null}

      {!project ? (
        <EmptyState
          title={f.noProject}
          description={f.noProjectHint}
          action={
            <Button variant="primary" size="sm" onClick={onOpenDemoProject}>
              {t.actions.openDemoProject}
            </Button>
          }
        />
      ) : !hasSession ? (
        <EmptyState
          title={f.noSession}
          description={f.noSessionHint}
          action={
            <Button variant="primary" size="sm" disabled={!canConnect} onClick={onConnectLean}>
              {t.actions.connectLean}
            </Button>
          }
        />
      ) : level === 'file' && !relativePath.endsWith('.lean') ? (
        <EmptyState title={f.fileMap.noFile} description={f.fileMap.noFileHint} />
      ) : level === 'element' && syncState === 'no-target' && !isProjectCockpit ? (
        <EmptyState title={f.noDeclarations} description={f.noDeclarationsHint} />
      ) : null}

      {isCockpit ? null : flow &&
        flow.declaration.keyword &&
        !isProvableDeclaration(flow.declaration) ? (
        <EmptyState title={f.notAProofTitle} description={f.notAProofBody} />
      ) : root?.kind === 'theorem' && root.proofStyle === 'term' ? (
        <EmptyState title={f.termProofTitle} description={f.termProofBody} />
      ) : null}

      {isCockpit ? null : level === 'element' && syncState === 'header-failed' ? (
        <StageBand stages={headerFailureStages(diagnostics)} level={detailLevel} t={f} />
      ) : flow && target ? (
        <DependencyBar
          flow={flow}
          phase={dependencyPhase}
          errorCode={dependencyErrorCode}
          onAnalyse={onAnalyseDependencies}
          onCancel={onCancelDependencies}
          t={f}
        />
      ) : null}

      {isProjectCockpit && project && hasSession && projectCockpit ? (
        <ProjectOverview
          data={projectCockpit}
          projectName={project.name}
          mapPhase={projectGraph.phase}
          onLoadMap={projectGraph.load}
          onOpenFile={(graphTarget) => {
            onSelectFile(graphTarget.relativePath);
            setCockpitScope('declaration');
          }}
          onOpenDeclaration={(declaration) => {
            if (declaration.relativePath !== relativePath) onSelectFile(declaration.relativePath);
            onSelectTarget({
              relativePath: declaration.relativePath,
              name: declaration.name,
              occurrence: declaration.occurrence,
            });
            setCockpitScope('declaration');
          }}
          onForget={onForgetObservations}
          locale={locale}
          exportMenu={
            <CockpitExportMenu
              build={buildProjectExport(projectCockpit, project.name, t, locale)}
              t={{ cockpit: t.cockpit }}
            />
          }
          t={{ cockpit: t.cockpit }}
        />
      ) : null}

      {isCockpit &&
      !isProjectCockpit &&
      project &&
      hasSession &&
      relativePath.endsWith('.lean') &&
      syncState !== 'no-target' ? (
        <ProofCockpit
          key={targetViewKey ?? ''}
          flow={flow}
          headerStages={syncState === 'header-failed' ? headerFailureStages(diagnostics) : null}
          isElaborating={
            syncState === 'elaborating' || syncState === 'loading' || syncState === 'syncing'
          }
          targetName={target?.name ?? null}
          projectName={project.name}
          relativePath={relativePath}
          declarations={declarations}
          projectGraph={projectGraph}
          fileGraph={fileGraph}
          dependencyPhase={dependencyPhase}
          onAnalyse={onAnalyseDependencies}
          onCancel={onCancelDependencies}
          journal={journal}
          session={journalSession}
          onClearJournal={onClearJournal}
          locale={locale}
          onShowNode={showInMap}
          onOpenWorkbench={onOpenWorkbench}
          onOpenTarget={openTarget}
          t={t}
        />
      ) : null}

      {!isCockpit &&
      graphState &&
      hasSession &&
      (level === 'project' || relativePath.endsWith('.lean')) ? (
        <GraphBar
          scope={level === 'project' ? 'project' : 'file'}
          graph={graphState.graph}
          phase={graphState.phase}
          errorCode={graphState.errorCode}
          onLoad={graphState.load}
          onCancel={graphState.cancel}
          t={f}
        />
      ) : null}

      {!isCockpit && graphState?.graph && graphState.graph.nodes.length === 0 ? (
        level === 'project' ? (
          <EmptyState title={f.projectMap.empty} description={f.projectMap.emptyHint} />
        ) : (
          <EmptyState title={f.noDeclarations} description={f.noDeclarationsHint} />
        )
      ) : null}

      {/* Empty (and hidden) when no map or source is shown. */}
      <div data-tour="explorer-map" className="empty:hidden">
        {isCockpit ? null : graphState?.graph && graphState.graph.nodes.length > 0 ? (
          <GraphMap
            key={`${level}:${graphState.graph.relativePath}`}
            viewKey={`${level}:${project?.rootPath}:${graphState.graph.relativePath}`}
            graph={graphState.graph}
            detailLevel={detailLevel}
            activeDocument={activeDocument}
            editorContent={editorContent}
            diagnostics={diagnostics}
            mapViews={mapViews}
            onChangeContent={onChangeContent}
            onOpenWorkbench={onOpenWorkbench}
            onOpen={openTarget}
            t={t}
          />
        ) : flow && target ? (
          <TargetMap
            key={`${target.relativePath}:${targetKey}`}
            viewKey={`${project?.rootPath}:${target.relativePath}:${targetKey}`}
            flow={flow}
            isAnalysing={dependencyPhase === 'running'}
            detailLevel={detailLevel}
            showStages={syncState !== 'header-failed'}
            activeDocument={activeDocument}
            editorContent={editorContent}
            diagnostics={diagnostics}
            mapViews={mapViews}
            onChangeContent={onChangeContent}
            onOpenWorkbench={onOpenWorkbench}
            ai={ai}
            t={t}
          />
        ) : activeDocument && project && level !== 'project' ? (
          <SourcePanel
            content={editorContent}
            fileName={activeDocument.relativePath}
            unsaved={activeDocument.isDirty}
            highlight={null}
            revealRequest={0}
            diagnostics={[]}
            onChange={onChangeContent}
            t={f}
          />
        ) : null}
      </div>

      {project && !isCockpit ? <FlowLegend t={f} /> : null}
    </main>
  );
};

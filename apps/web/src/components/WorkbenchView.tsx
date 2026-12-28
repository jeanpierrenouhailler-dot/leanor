import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  FileCog,
  FolderClosed,
  FolderOpen,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { SupportedLocale, TranslationDictionary } from '@lvl/i18n';
import { MathExpression } from '@lvl/math-renderer';
import {
  createStaticPedagogicalExplanation,
  type Diagnostic,
  type Document,
  type DocumentDeclaration,
  type DocumentPosition,
  type DocumentRange,
  type EngineConnectionState,
  type Explanation,
  type LeanWidgetView,
  type Project,
  type ProofSnapshot,
  type ProofTimeline,
  type SubexprPopupInfo,
  type TaggedTextNode,
  type VerificationResult,
} from '@lvl/proof-model';
import {
  Button,
  EmptyState,
  InfoTip,
  PanelHeader,
  StaticExampleNotice,
  StatusLabel,
} from '@lvl/ui';
import { ProofFlowVisualizer, ProofStateView } from '@lvl/visualizations';
import { AiAssistantCard } from './AiAssistantCard';
import { LeanWidgetsCard } from './LeanWidgetsCard';
import { DisclosureLevelSwitch } from './DisclosureLevelSwitch';
import { ProjectDeleteModal, ProjectRenameModal } from './ProjectActionModal';
import { NewProjectFileForm, type NewFileError } from './NewProjectFileForm';
import { VerificationBadge } from './VerificationBadge';
import type { BridgeLogRecord } from '../bridgeClient';
import { useDisclosureLevel } from '../useDisclosureLevel';

/**
 * Project settings files (lakefile, toolchain pin, manifest…) are not Lean
 * code: they must be visually distinct in the file list and never presented
 * as executable/verifiable content.
 */
const isConfigFilePath = (relativePath: string) => !relativePath.endsWith('.lean');

function configTooltipFor(relativePath: string, t: TranslationDictionary): string {
  const base = relativePath.split('/').pop() ?? relativePath;
  if (base === 'lakefile.toml' || base === 'lakefile.lean') {
    return t.tooltips.fileConfigLakefile;
  }
  if (base === 'lean-toolchain') {
    return t.tooltips.fileConfigToolchain;
  }
  if (base === 'lake-manifest.json') {
    return t.tooltips.fileConfigManifest;
  }
  return t.tooltips.fileConfigGeneric;
}

export interface WorkbenchViewProps {
  connectionState: EngineConnectionState;
  connectionError: string | null;
  project: Project | null;
  activeDocument: Document | null;
  editorContent: string;
  cursorPos: DocumentPosition;
  diagnostics: Diagnostic[];
  declarations?: DocumentDeclaration[];
  selectedDeclarationId?: string | null;
  proofSnapshot: ProofSnapshot | null;
  /** Widgets of Lean at the cursor. */
  leanWidgets?: LeanWidgetView[];
  proofTimeline: ProofTimeline | null;
  inspectedSubexpr?: SubexprPopupInfo | null;
  isInspectingSubexpr?: boolean;
  subexprUnavailable?: boolean;
  isFileProcessing?: boolean;
  fileProgressInfo?: { currentLine: number; totalLines: number; activeRanges: number } | null;
  verification: VerificationResult | null;
  logs: BridgeLogRecord[];
  locale: SupportedLocale;
  t: TranslationDictionary;
  availableProjects: Project[];
  onOpenProjectPath: (projectPath: string) => void;
  onRenameProject: (newName: string) => void;
  onDeleteProject: () => void;
  onSaveDocument: () => void;
  /** The editor text differs from the file on disk (defaults to `activeDocument.isDirty`). */
  hasUnsavedChanges?: boolean;
  /** A theorem was just added to the editor by the library: tell that it is not saved. */
  importNotice?: { name: string; file: string } | null;
  onDismissImportNotice?: () => void;
  /** The open file changed on disk outside the application. */
  diskChanged?: boolean;
  onReloadFromDisk?: () => void;
  onKeepEditorVersion?: () => void;
  onOpenDemoProject: () => void;
  onInspectExternalProject: (projectPath: string) => void;
  onRequestTrustApproval: () => void;
  onCloseProject: () => void;
  onSelectFile: (relativePath: string) => void;
  /** Creates an empty Lean file in the open project and opens it. */
  onCreateFile?: (relativePath: string) => Promise<NewFileError | null>;
  onSelectDeclaration?: (declaration: DocumentDeclaration) => void;
  onChangeEditorContent: (value: string) => void;
  onCursorChange: (pos: DocumentPosition) => void;
  onSyncDocument: () => void;
  onResetDocument: () => void;
  onConnectLean: () => void;
  onDisconnectLean: () => void;
  onRefreshEnvironment: () => void;
  onQueryProofState: () => void;
  onQueryTimeline: () => void;
  onInspectSubexpr?: (node: TaggedTextNode, exprText: string) => void;
  onClearSubexpr?: () => void;
  aiExplanation?: Explanation | null;
  aiBusy?: boolean;
  aiError?: string | null;
  aiConfigured?: boolean;
  aiModel?: string | null;
  subexprStale?: boolean;
  onExplainWithAi?: () => void;
}

type BottomTab = 'diagnostics' | 'verification' | 'logs';
type RightTab = 'state' | 'flow';

/**
 * A long qualified name keeps its last part in sight: the namespace is what
 * gets cut ("…Examples.add_comm"), and the whole name stays on hover.
 */
const DeclarationName: React.FC<{ name: string }> = ({ name }) => {
  const cut = name.lastIndexOf('.', name.length - 2);
  const namespace = cut > 0 ? name.slice(0, cut + 1) : '';
  const short = cut > 0 ? name.slice(cut + 1) : name;
  return (
    <span className="flex min-w-0 font-mono" title={name}>
      {namespace ? (
        <span className="truncate min-w-0 opacity-70" aria-hidden="true">
          {namespace}
        </span>
      ) : null}
      <span className="truncate shrink-0 max-w-full" aria-hidden={namespace ? true : undefined}>
        {short}
      </span>
      {namespace ? <span className="sr-only">{name}</span> : null}
    </span>
  );
};

export const WorkbenchView: React.FC<WorkbenchViewProps> = ({
  connectionState,
  connectionError,
  project,
  activeDocument,
  editorContent,
  cursorPos,
  diagnostics,
  declarations = [],
  selectedDeclarationId = null,
  proofSnapshot,
  leanWidgets = [],
  proofTimeline,
  inspectedSubexpr = null,
  isInspectingSubexpr = false,
  subexprUnavailable = false,
  isFileProcessing = false,
  fileProgressInfo = null,
  verification,
  logs,
  locale,
  t,
  availableProjects,
  onOpenProjectPath,
  onRenameProject,
  onDeleteProject,
  onSaveDocument,
  hasUnsavedChanges,
  importNotice,
  onDismissImportNotice,
  diskChanged = false,
  onReloadFromDisk,
  onKeepEditorVersion,
  onOpenDemoProject,
  onInspectExternalProject,
  onRequestTrustApproval,
  onCloseProject,
  onSelectFile,
  onCreateFile,
  onSelectDeclaration,
  onChangeEditorContent,
  onCursorChange,
  onSyncDocument,
  onResetDocument,
  onConnectLean,
  onDisconnectLean,
  onRefreshEnvironment,
  onQueryProofState,
  onQueryTimeline,
  onInspectSubexpr,
  onClearSubexpr,
  aiExplanation = null,
  aiBusy = false,
  aiError = null,
  aiConfigured = false,
  aiModel = null,
  subexprStale = false,
  onExplainWithAi,
}) => {
  const [bottomTab, setBottomTab] = useState<BottomTab>('diagnostics');
  const [rightTab, setRightTab] = useState<RightTab>('state');
  const [editorMode, setEditorMode] = useState<'edit' | 'formatted'>('edit');
  const [disclosureLevel, setDisclosureLevel] = useDisclosureLevel();
  const [externalPathInput, setExternalPathInput] = useState('');
  const [showProjectDetails, setShowProjectDetails] = useState(false);
  const [projectSearch, setProjectSearch] = useState('');
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const isLeanConnected = connectionState === 'connected';
  const isConfigDocument = activeDocument !== null && isConfigFilePath(activeDocument.relativePath);
  const isBusy =
    connectionState === 'starting' ||
    connectionState === 'connecting' ||
    connectionState === 'disconnecting';

  const codeLines = useMemo(() => editorContent.split('\n'), [editorContent]);

  const duplicateProjectNames = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of availableProjects) {
      counts.set(p.name, (counts.get(p.name) ?? 0) + 1);
    }
    return new Set(
      Array.from(counts.entries())
        .filter(([, c]) => c > 1)
        .map(([name]) => name),
    );
  }, [availableProjects]);

  const matchingProjects = useMemo(() => {
    const query = projectSearch.trim().toLowerCase();
    const projects = [...availableProjects].sort((a, b) => {
      if (project && a.rootPath === project.rootPath) return -1;
      if (project && b.rootPath === project.rootPath) return 1;
      return a.name.localeCompare(b.name) || a.rootPath.localeCompare(b.rootPath);
    });
    if (!query) {
      return projects;
    }
    return projects.filter(
      (p) => p.name.toLowerCase().includes(query) || p.rootPath.toLowerCase().includes(query),
    );
  }, [availableProjects, project, projectSearch]);

  const unsaved = Boolean(activeDocument && (hasUnsavedChanges ?? activeDocument.isDirty));
  const canSaveDocument = Boolean(project && !project.isIsolatedDemo && unsaved);
  const unsavedBadge = (
    <span
      role="status"
      title={t.unsaved.badgeTip}
      className="inline-flex items-center gap-1 rounded-full border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-200"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" aria-hidden="true" />
      {t.unsaved.badge}
    </span>
  );

  const staticExplanation = useMemo(() => {
    if (!activeDocument || isLeanConnected) {
      return null;
    }
    return createStaticPedagogicalExplanation({
      id: `static-note-${activeDocument.relativePath}`,
      targetId: activeDocument.id,
      language: locale,
      title:
        locale === 'fr'
          ? `Note statique sur ${activeDocument.relativePath}`
          : `Static note for ${activeDocument.relativePath}`,
      body:
        locale === 'fr'
          ? 'Exemple statique : Lean n’est pas connecté. Pour observer les diagnostics et les buts réels de ce fichier, connectez Lean 4.'
          : 'Static example: Lean is not connected. To see the real diagnostics and goals of this file, connect Lean 4.',
    });
  }, [activeDocument, isLeanConnected, locale]);

  const handleTextareaCursor = (el: HTMLTextAreaElement) => {
    const selectionStart = el.selectionStart ?? 0;
    const before = el.value.slice(0, selectionStart);
    const lines = before.split('\n');
    const line = Math.max(0, lines.length - 1);
    const character = lines[lines.length - 1]?.length ?? 0;
    onCursorChange({ line, character });
  };

  // Timeline/tree selection drives the editor: moves the cursor to the step
  // start and, in edit mode, selects the full tactic line(s) so the exact
  // range the snapshot came from is visible.
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const handleSelectStepRange = (range: DocumentRange) => {
    onCursorChange({ line: range.start.line, character: range.start.character });
    const el = editorRef.current;
    if (!el) {
      return;
    }
    const lines = editorContent.split('\n');
    let start = 0;
    for (let i = 0; i < range.start.line; i += 1) {
      start += (lines[i]?.length ?? 0) + 1;
    }
    let end = start;
    for (let i = range.start.line; i <= range.end.line; i += 1) {
      end += (lines[i]?.length ?? 0) + 1;
    }
    el.focus();
    el.setSelectionRange(start, Math.min(end, el.value.length));
  };

  const handleExternalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = externalPathInput.trim();
    if (trimmed) {
      onInspectExternalProject(trimmed);
    }
  };

  return (
    <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT COLUMN: Project & Files */}
        <section
          aria-label={t.panels.projectAndFiles}
          data-tour="project-panel"
          className="lg:col-span-4 xl:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden"
        >
          <PanelHeader
            title={t.panels.projectAndFiles}
            subtitle={project ? project.name : t.projectStates.closed}
            tip={t.tooltips.wbProjectPanel}
            actions={
              project ? (
                <Button variant="ghost" size="sm" onClick={onCloseProject}>
                  <FolderClosed className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.actions.close}</span>
                </Button>
              ) : null
            }
          />

          <div className="p-4 flex-1 flex flex-col space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.project.workspaceHeading}
                <InfoTip text={t.tooltips.wbProjectSearch} />
              </div>
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={projectSearch}
                  onChange={(e) => setProjectSearch(e.target.value)}
                  placeholder={t.project.searchPlaceholder}
                  aria-label={t.project.searchPlaceholder}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 pl-8 pr-2 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <ul className="space-y-0.5 max-h-40 overflow-auto">
                {matchingProjects.length === 0 ? (
                  <li className="px-2 py-1.5 text-[11px] text-slate-400">{t.project.noResults}</li>
                ) : (
                  matchingProjects.map((entry) => {
                    const isActive = project?.rootPath === entry.rootPath;
                    return (
                      <li key={entry.rootPath}>
                        <button
                          type="button"
                          onClick={() => onOpenProjectPath(entry.rootPath)}
                          title={entry.rootPath}
                          className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-medium'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <FolderOpen
                              className="w-3.5 h-3.5 shrink-0 text-slate-400"
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {entry.name}
                              {duplicateProjectNames.has(entry.name) ? (
                                <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">
                                  {' · '}
                                  {entry.rootPath.split('/').slice(-2, -1)[0]}
                                </span>
                              ) : null}
                            </span>
                          </span>
                          {isActive ? (
                            <span className="shrink-0 rounded-md bg-blue-100 dark:bg-blue-900 border border-blue-200 dark:border-blue-800 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide">
                              {t.project.activeProjectBadge}
                            </span>
                          ) : null}
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>

            {!project ? (
              <EmptyState
                title={t.project.noProjectTitle}
                description={t.project.noProjectDescription}
                action={
                  <Button variant="primary" size="sm" onClick={onOpenDemoProject}>
                    <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.actions.openDemoProject}</span>
                  </Button>
                }
              />
            ) : (
              <>
                <div className="space-y-2 pb-3 border-b border-slate-200 dark:border-slate-800 text-xs">
                  <div className="font-medium text-slate-800 dark:text-slate-200">
                    {project.isIsolatedDemo ? t.project.isolatedDemoBadge : project.name}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    {project.trustStatus === 'untrusted' ? (
                      <>
                        <ShieldAlert
                          className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-amber-800 dark:text-amber-300 font-medium">
                          {t.workspaceTrust.untrustedBadge}
                        </span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck
                          className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                          {project.trustStatus === 'trusted-demo'
                            ? t.workspaceTrust.trustedBadgeDemo
                            : t.workspaceTrust.trustedBadgeUser}
                        </span>
                      </>
                    )}
                    <InfoTip text={t.tooltips.wbTrustBadge} />
                  </div>
                  {project.trustStatus === 'untrusted' ? (
                    <Button variant="secondary" size="sm" onClick={onRequestTrustApproval}>
                      <span>{t.workspaceTrust.approveButton}</span>
                    </Button>
                  ) : null}
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 underline underline-offset-2"
                    onClick={() => setShowProjectDetails((v) => !v)}
                    aria-expanded={showProjectDetails}
                  >
                    {showProjectDetails ? '▾' : '▸'} {t.project.technicalDetails}
                  </button>
                  {showProjectDetails ? (
                    <>
                      <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          {t.project.toolchainLabel}
                          <InfoTip text={t.tooltips.wbToolchain} />
                        </span>
                        <span className="font-mono tabular-nums">
                          {project.leanToolchain ?? '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          {t.project.mathlibLabel}
                          <InfoTip text={t.tooltips.wbMathlib} />
                        </span>
                        <span>
                          {project.hasMathlib
                            ? `${t.project.mathlibPresent}${project.mathlibVersion ? ` (${project.mathlibVersion})` : ''}`
                            : t.project.mathlibAbsent}
                        </span>
                      </div>
                    </>
                  ) : null}
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                    {t.project.readOnlyNote}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={!canSaveDocument}
                        onClick={() => onSaveDocument()}
                      >
                        <Save className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.actions.saveDocument}</span>
                      </Button>
                      <InfoTip
                        text={
                          project.isIsolatedDemo ? t.project.readOnlyNote : t.tooltips.wbProjectSave
                        }
                      />
                    </span>
                    {canSaveDocument ? unsavedBadge : null}
                    {project.isIsolatedDemo ? null : (
                      <>
                        <span className="inline-flex items-center gap-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setRenameModalOpen(true)}
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.actions.renameProject}</span>
                          </Button>
                          <InfoTip text={t.tooltips.wbProjectRename} />
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setDeleteModalOpen(true)}
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.actions.deleteProject}</span>
                          </Button>
                          <InfoTip text={t.tooltips.wbProjectDelete} />
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                    {t.project.filesHeading}
                    <InfoTip text={t.tooltips.wbFiles} />
                  </div>
                  {onCreateFile ? (
                    <NewProjectFileForm
                      t={t}
                      blocked={
                        project.isIsolatedDemo
                          ? 'demo'
                          : project.trustStatus !== 'trusted-user'
                            ? 'untrusted'
                            : null
                      }
                      hasMathlib={Boolean(project.hasMathlib)}
                      suggestedFolder={
                        project.files
                          .find(
                            (file) => file.extension === '.lean' && file.relativePath.includes('/'),
                          )
                          ?.relativePath.replace(/\/[^/]*$/, '') ?? null
                      }
                      onCreate={onCreateFile}
                    />
                  ) : null}
                  <ul className="space-y-1">
                    {project.files.map((file) => {
                      const isSelected = activeDocument?.relativePath === file.relativePath;
                      // The open file of a user project: green once the editor holds what is
                      // on disk, amber while it has unsaved changes.
                      const savedState =
                        isSelected && !project.isIsolatedDemo
                          ? unsaved
                            ? 'unsaved'
                            : 'saved'
                          : null;
                      const isLeanFile = file.extension === '.lean';
                      const configTip = isLeanFile
                        ? t.tooltips.wbFileEntry
                        : configTooltipFor(file.relativePath, t);
                      return (
                        <li key={file.relativePath}>
                          <button
                            type="button"
                            onClick={() => onSelectFile(file.relativePath)}
                            data-tour={
                              file.relativePath === 'Phase0Demo/ProgressiveExamples.lean'
                                ? 'video-demo-progressive-file'
                                : undefined
                            }
                            title={configTip}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                              savedState === 'saved'
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-medium ring-1 ring-emerald-200 dark:ring-emerald-800'
                                : savedState === 'unsaved'
                                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 font-medium ring-1 ring-amber-200 dark:ring-amber-800'
                                  : isSelected
                                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-medium'
                                    : isLeanFile
                                      ? 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              {isLeanFile ? (
                                <FileCode2
                                  className="w-3.5 h-3.5 shrink-0 text-blue-600 dark:text-blue-400"
                                  aria-hidden="true"
                                />
                              ) : (
                                <FileCog
                                  className="w-3.5 h-3.5 shrink-0 text-slate-400"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="truncate font-mono">{file.relativePath}</span>
                              {savedState === 'saved' ? (
                                <CheckCircle2
                                  className="shrink-0 w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                                  role="img"
                                  aria-label={t.unsaved.fileSavedMark}
                                >
                                  <title>{t.unsaved.fileSavedMark}</title>
                                </CheckCircle2>
                              ) : null}
                              {isSelected && unsaved ? (
                                <span
                                  className="shrink-0 w-2 h-2 rounded-full bg-amber-500"
                                  role="img"
                                  aria-label={t.unsaved.fileMark}
                                  title={t.unsaved.fileMark}
                                />
                              ) : null}
                              {!isLeanFile ? (
                                <span className="shrink-0 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                  {t.project.configBadge}
                                </span>
                              ) : null}
                            </span>
                            <span
                              className={`text-[11px] font-mono tabular-nums shrink-0 ${
                                savedState === 'saved'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-400'
                              }`}
                            >
                              {file.sizeBytes}B
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {activeDocument ? (
                  <div
                    className="space-y-1.5 pt-3 border-t border-slate-200 dark:border-slate-800"
                    data-tour="declarations"
                  >
                    <div className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t.outline.heading}
                      <InfoTip text={t.tooltips.wbDeclarations} />
                    </div>
                    {!isLeanConnected ? (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        {t.outline.emptyDisconnected}
                      </p>
                    ) : declarations.length === 0 ? (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        {t.outline.emptyConnected}
                      </p>
                    ) : (
                      <ul className="space-y-1 max-h-44 overflow-y-auto pr-0.5">
                        {declarations.map((decl) => {
                          const isSelected = selectedDeclarationId === decl.id;
                          return (
                            <li key={decl.id}>
                              <button
                                type="button"
                                onClick={() => onSelectDeclaration?.(decl)}
                                data-tour={
                                  decl.name.endsWith('or_comm_and_demo')
                                    ? 'video-demo-branching-declaration'
                                    : undefined
                                }
                                title={t.tooltips.wbDeclarationEntry}
                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-medium'
                                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                                    {decl.kind}
                                  </span>
                                  <DeclarationName name={decl.name} />
                                </span>
                                <span className="text-[11px] text-slate-400 font-mono tabular-nums shrink-0">
                                  L{decl.range.start.line + 1}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                ) : null}
              </>
            )}

            {/* Read-only external workspace inspection form */}
            <form
              onSubmit={handleExternalSubmit}
              className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2"
            >
              <label
                htmlFor="external-project-path"
                className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400"
              >
                {t.workspaceTrust.inspectExternalButton}
                <InfoTip text={t.tooltips.wbExternalLabel} />
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="external-project-path"
                  type="text"
                  value={externalPathInput}
                  onChange={(e) => setExternalPathInput(e.target.value)}
                  placeholder={t.workspaceTrust.externalPathPlaceholder}
                  title={t.tooltips.wbExternalInput}
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  disabled={!externalPathInput.trim()}
                  title={t.tooltips.wbExternalSubmit}
                >
                  <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              </div>
            </form>
          </div>
        </section>

        {/* CENTER COLUMN: Lean Code Workspace */}
        <section
          aria-label={t.panels.leanEditor}
          data-tour="lean-editor"
          className="lg:col-span-8 xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden"
        >
          <PanelHeader
            title={t.panels.leanEditor}
            subtitle={activeDocument ? activeDocument.relativePath : t.editor.noFileSelected}
            tip={t.tooltips.edEditor}
            actions={
              activeDocument ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => setEditorMode('edit')}
                      className={`px-2 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                        editorMode === 'edit'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-medium'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {t.editor.modeEdit}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorMode('formatted')}
                      className={`px-2 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                        editorMode === 'formatted'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-medium'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {t.editor.modeView}
                    </button>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={onResetDocument}
                    title={t.actions.resetDocument}
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                  <span className="inline-flex items-center gap-1">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={!isLeanConnected || isConfigDocument}
                      onClick={onSyncDocument}
                      data-tour="sync-document"
                    >
                      <span>{t.actions.syncDocument}</span>
                    </Button>
                    <InfoTip text={t.tooltips.edSync} side="bottom" />
                  </span>
                  {unsaved && !project?.isIsolatedDemo ? unsavedBadge : null}
                  {verification && !isConfigDocument ? (
                    <VerificationBadge
                      verification={verification}
                      onClick={() => {
                        setBottomTab('verification');
                        document
                          .querySelector('[data-tour="verification-result"]')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                      }}
                      t={t}
                    />
                  ) : null}
                </div>
              ) : null
            }
          />

          <div className="p-4 flex-1 flex flex-col space-y-3">
            {diskChanged && activeDocument ? (
              <div
                role="alert"
                className="flex flex-wrap items-start gap-2 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-900 dark:text-red-100 leading-relaxed"
              >
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                <span className="flex-1 min-w-[12rem]">
                  {(unsaved ? t.unsaved.diskChangedUnsaved : t.unsaved.diskChanged).replace(
                    '{file}',
                    activeDocument.relativePath,
                  )}
                </span>
                {onReloadFromDisk ? (
                  <Button variant="secondary" size="sm" onClick={onReloadFromDisk}>
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.unsaved.reloadFromDisk}</span>
                  </Button>
                ) : null}
                {onKeepEditorVersion ? (
                  <Button variant="ghost" size="sm" onClick={onKeepEditorVersion}>
                    <span>{t.unsaved.keepEditorVersion}</span>
                  </Button>
                ) : null}
              </div>
            ) : null}
            {importNotice && activeDocument?.relativePath === importNotice.file && unsaved ? (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-900 dark:text-amber-100 leading-relaxed"
              >
                <Save className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                <span className="flex-1">
                  {t.unsaved.importNotice
                    .replace('{name}', importNotice.name)
                    .replace('{file}', importNotice.file)}
                </span>
                {canSaveDocument ? (
                  <Button variant="secondary" size="sm" onClick={() => onSaveDocument()}>
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.actions.saveDocument}</span>
                  </Button>
                ) : null}
                {onDismissImportNotice ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onDismissImportNotice}
                    aria-label={t.unsaved.dismiss}
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                ) : null}
              </div>
            ) : null}
            {activeDocument && isConfigFilePath(activeDocument.relativePath) ? (
              <StaticExampleNotice
                title={t.tooltips.fileConfigNoticeTitle}
                body={t.tooltips.fileConfigNoticeBody}
              />
            ) : null}
            {!isLeanConnected && activeDocument ? (
              <StaticExampleNotice
                title={t.editor.staticExampleTitle}
                body={t.editor.staticExampleNotice}
              />
            ) : null}

            {!activeDocument ? (
              <EmptyState title={t.panels.leanEditor} description={t.editor.noFileSelected} />
            ) : (
              <>
                <div className="flex-1 min-h-[340px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden flex flex-col">
                  {editorMode === 'edit' ? (
                    <div className="flex flex-1 overflow-auto">
                      <div
                        aria-hidden="true"
                        className="select-none py-3 px-2.5 text-right font-mono text-xs leading-relaxed text-slate-400 dark:text-slate-600 bg-slate-100/70 dark:bg-slate-900/60 border-r border-slate-200 dark:border-slate-800 tabular-nums"
                      >
                        {codeLines.map((_, idx) => (
                          <div key={idx}>{idx + 1}</div>
                        ))}
                      </div>
                      <textarea
                        ref={editorRef}
                        aria-label={t.panels.leanEditor}
                        value={editorContent}
                        onChange={(e) => onChangeEditorContent(e.target.value)}
                        onClick={(e) => handleTextareaCursor(e.currentTarget)}
                        onKeyUp={(e) => handleTextareaCursor(e.currentTarget)}
                        spellCheck={false}
                        className="flex-1 p-3 bg-transparent font-mono text-[13px] leading-relaxed text-slate-900 dark:text-slate-100 resize-none focus:outline-none min-h-[320px]"
                      />
                    </div>
                  ) : (
                    <div className="flex-1 overflow-auto p-3 space-y-0.5">
                      {codeLines.map((lineText, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onCursorChange({ line: idx, character: 0 })}
                          className={`w-full text-left flex items-baseline gap-3 px-1.5 py-0.5 rounded hover:bg-slate-200/50 dark:hover:bg-slate-800/60 cursor-pointer ${
                            cursorPos.line === idx ? 'bg-blue-50/70 dark:bg-blue-950/40' : ''
                          }`}
                        >
                          <span className="w-7 text-right font-mono text-xs text-slate-400 tabular-nums shrink-0">
                            {idx + 1}
                          </span>
                          <MathExpression expression={lineText || ' '} className="whitespace-pre" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    {t.editor.cursorLabel}: L{cursorPos.line + 1}:C{cursorPos.character + 1}
                    <InfoTip text={t.tooltips.edCursor} />
                  </span>
                  <span className="inline-flex items-center gap-1">
                    {t.editor.versionLabel} {activeDocument.version} ·{' '}
                    {unsaved ? t.editor.unsavedChanges : t.editor.synced}
                    <InfoTip text={t.tooltips.edVersion} />
                  </span>
                </div>
              </>
            )}
          </div>
        </section>

        {/* RIGHT COLUMN: Collapsible AI Assistant above Proof State / Interactive Flow */}
        <div className="lg:col-span-12 xl:col-span-4 flex flex-col gap-4">
          {onExplainWithAi ? (
            <AiAssistantCard
              explanation={aiExplanation}
              isBusy={aiBusy}
              error={aiError}
              configured={aiConfigured}
              modelName={aiModel}
              defaultOpen={false}
              onExplain={onExplainWithAi}
              t={t}
            />
          ) : null}

          <section
            aria-label={t.panels.proofInformation}
            data-tour="proof-state"
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden"
          >
            <PanelHeader
              title={t.panels.proofInformation}
              subtitle={t.panels.engineConnection}
              tip={t.tooltips.psPanel}
              actions={
                rightTab === 'flow' ? (
                  <span className="inline-flex items-center gap-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!isLeanConnected || !activeDocument}
                      onClick={onQueryTimeline}
                    >
                      <span>{t.visualizer.extractTimeline}</span>
                    </Button>
                    <InfoTip text={t.tooltips.psExtractTimeline} side="bottom" />
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!isLeanConnected || !activeDocument}
                      onClick={onQueryProofState}
                      data-tour="query-proof-state"
                    >
                      <span>{t.actions.queryProofState}</span>
                    </Button>
                    <InfoTip text={t.tooltips.psQueryState} side="bottom" />
                  </span>
                )
              }
            />

            <div className="p-4 flex-1 flex flex-col space-y-4 overflow-auto">
              {/* Engine Connection Zone */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t.panels.engineConnection}
                    <InfoTip text={t.tooltips.psEngine} />
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    {isFileProcessing && isLeanConnected
                      ? fileProgressInfo && fileProgressInfo.totalLines > 0
                        ? t.verification.checkingProgress
                            .replace('{line}', String(fileProgressInfo.currentLine))
                            .replace('{total}', String(fileProgressInfo.totalLines))
                        : t.verification.checking
                      : t.connectionStates[connectionState]}
                  </span>
                </div>

                {connectionError ? (
                  <div className="rounded-md border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                    {connectionError}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-2">
                  {isLeanConnected ? (
                    <span className="inline-flex items-center gap-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isBusy}
                        onClick={onDisconnectLean}
                      >
                        <Square className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.actions.disconnectLean}</span>
                      </Button>
                      <InfoTip text={t.tooltips.psDisconnect} side="bottom" />
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Button variant="primary" size="sm" disabled={isBusy} onClick={onConnectLean}>
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.actions.connectLean}</span>
                      </Button>
                      <InfoTip text={t.tooltips.psConnect} side="bottom" />
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Button variant="ghost" size="sm" onClick={onRefreshEnvironment}>
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.actions.recheckEnvironment}</span>
                    </Button>
                    <InfoTip text={t.tooltips.psRefreshEnv} side="bottom" />
                  </span>
                </div>
              </div>

              {/* Proof State vs Interactive Flow Switcher + Progressive Disclosure Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <div
                    role="tablist"
                    aria-label={t.panels.proofInformation}
                    data-tour="proof-graph"
                    className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={rightTab === 'state'}
                      onClick={() => setRightTab('state')}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        rightTab === 'state'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {t.visualizer.stateTabLabel}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={rightTab === 'flow'}
                      data-tour="video-proof-flow-tab"
                      onClick={() => setRightTab('flow')}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        rightTab === 'flow'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {t.visualizer.tabLabel}
                    </button>
                  </div>
                  <InfoTip
                    text={rightTab === 'state' ? t.tooltips.psTabState : t.tooltips.psTabFlow}
                    side="bottom"
                  />
                </div>

                <DisclosureLevelSwitch
                  level={disclosureLevel}
                  onChange={setDisclosureLevel}
                  t={t}
                />
              </div>

              {rightTab === 'state' ? (
                <ProofStateView
                  snapshot={proofSnapshot}
                  leanConnected={isLeanConnected}
                  staticExplanation={staticExplanation}
                  onInspectSubexpr={onInspectSubexpr}
                  inspectedSubexpr={inspectedSubexpr}
                  isInspectingSubexpr={isInspectingSubexpr}
                  subexprUnavailable={subexprUnavailable}
                  subexprStale={subexprStale}
                  onClearSubexpr={onClearSubexpr}
                  disclosureLevel={disclosureLevel}
                  t={t}
                />
              ) : (
                <ProofFlowVisualizer
                  timeline={proofTimeline}
                  leanConnected={isLeanConnected}
                  locale={locale}
                  onSelectStepRange={(range) => handleSelectStepRange(range)}
                  onQueryTimeline={onQueryTimeline}
                  onInspectSubexpr={onInspectSubexpr}
                  inspectedSubexpr={inspectedSubexpr}
                  isInspectingSubexpr={isInspectingSubexpr}
                  subexprUnavailable={subexprUnavailable}
                  subexprStale={subexprStale}
                  onClearSubexpr={onClearSubexpr}
                  disclosureLevel={disclosureLevel}
                  t={t}
                />
              )}

              <LeanWidgetsCard widgets={leanWidgets} t={t} />
            </div>
          </section>
        </div>
      </div>

      {/* BOTTOM ZONE: Diagnostics, Verification Result & Technical Logs */}
      <section
        data-tour="verification-result"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70">
          <div className="flex items-center gap-1" role="tablist">
            {(
              [
                { id: 'diagnostics', label: `${t.panels.diagnostics} (${diagnostics.length})` },
                { id: 'verification', label: t.panels.verificationResult },
                { id: 'logs', label: `${t.panels.technicalLogs} (${logs.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={bottomTab === tab.id}
                onClick={() => setBottomTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  bottomTab === tab.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
            <InfoTip
              text={
                bottomTab === 'diagnostics'
                  ? t.tooltips.btDiagnostics
                  : bottomTab === 'verification'
                    ? t.tooltips.btVerification
                    : t.tooltips.btLogs
              }
              side="bottom"
            />
          </div>

          {verification ? (
            <span className="inline-flex items-center gap-1.5">
              <StatusLabel
                tone={
                  verification.status === 'verified_by_lean'
                    ? 'success'
                    : verification.status === 'failed_in_lean'
                      ? 'error'
                      : verification.status === 'checking'
                        ? 'pending'
                        : 'warning'
                }
                label={t.verification[verification.status]}
                detail={`${t.verification.authorityLabel}: ${
                  verification.authority === 'lean-4'
                    ? t.verification.authorityLean4
                    : t.verification.authorityNone
                }`}
              />
              <InfoTip text={t.tooltips.btVerifStatus} side="bottom" />
            </span>
          ) : null}
        </div>

        <div className="p-4 max-h-64 overflow-auto">
          {bottomTab === 'diagnostics' ? (
            diagnostics.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isLeanConnected ? t.diagnostics.emptyConnected : t.diagnostics.emptyDisconnected}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-4 font-medium">{t.diagnostics.lineCol}</th>
                      <th className="py-2 pr-4 font-medium">Severity</th>
                      <th className="py-2 pr-4 font-medium">Source</th>
                      <th className="py-2 font-medium">Message</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {diagnostics.map((diag) => (
                      <tr key={diag.id}>
                        <td className="py-2 pr-4 font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {diag.range.start.line + 1}:{diag.range.start.character + 1}
                        </td>
                        <td className="py-2 pr-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            {diag.severity === 'error' ? (
                              <XCircle
                                className="w-3.5 h-3.5 text-red-600 dark:text-red-400"
                                aria-hidden="true"
                              />
                            ) : diag.severity === 'warning' ? (
                              <AlertTriangle
                                className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400"
                                aria-hidden="true"
                              />
                            ) : (
                              <CheckCircle2
                                className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400"
                                aria-hidden="true"
                              />
                            )}
                            <span>{t.diagnostics.severity[diag.severity]}</span>
                          </span>
                        </td>
                        <td className="py-2 pr-4 font-mono text-slate-500 dark:text-slate-400">
                          {diag.source}
                        </td>
                        <td className="py-2 font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                          {diag.message}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : null}

          {bottomTab === 'verification' ? (
            verification ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                  <div className="text-slate-500 dark:text-slate-400">
                    {t.panels.verificationResult}
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {t.verification[verification.status]}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                  <div className="text-slate-500 dark:text-slate-400">
                    {t.verification.authorityLabel}
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {verification.authority === 'lean-4'
                      ? t.verification.authorityLean4
                      : t.verification.authorityNone}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                  <div className="text-slate-500 dark:text-slate-400">Counters</div>
                  <div className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    Errors: {verification.errorCount} · Warnings: {verification.warningCount} ·
                    Info: {verification.infoCount}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.verification.not_verified}
              </p>
            )
          ) : null}

          {bottomTab === 'logs' ? (
            logs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.logs.empty}</p>
            ) : (
              <div className="space-y-1.5 font-mono text-xs">
                {logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start gap-3 text-slate-700 dark:text-slate-300 border-b border-slate-100 dark:border-slate-800/70 pb-1"
                  >
                    <span className="text-slate-400 tabular-nums shrink-0">
                      {entry.timestamp.slice(11, 19)}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 shrink-0">
                      [{entry.category}]
                    </span>
                    <span className="break-all">{entry.message}</span>
                  </div>
                ))}
              </div>
            )
          ) : null}
        </div>
      </section>

      <ProjectRenameModal
        project={project}
        open={renameModalOpen}
        onCancel={() => setRenameModalOpen(false)}
        onConfirm={(newName) => {
          setRenameModalOpen(false);
          onRenameProject(newName);
        }}
        t={t}
      />

      <ProjectDeleteModal
        project={project}
        open={deleteModalOpen}
        onCancel={() => setDeleteModalOpen(false)}
        onConfirm={() => {
          setDeleteModalOpen(false);
          onDeleteProject();
        }}
        t={t}
      />
    </main>
  );
};

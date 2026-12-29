import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getDictionary, type SupportedLocale } from '@lvl/i18n';
import {
  createUnavailableProofSnapshot,
  createUnavailableProofTimeline,
  deriveVerificationResultFromDiagnostics,
  isProvableDeclaration,
  type Diagnostic,
  type Document,
  type DocumentDeclaration,
  type DocumentPosition,
  type DocumentRange,
  type EngineConnectionState,
  type Explanation,
  type FlowAiRequest,
  type LeanEnvironment,
  type LeanSession,
  type Project,
  type ProofSnapshot,
  type ProofTimeline,
  type SubexprPopupInfo,
  type TaggedTextNode,
  type VerificationResult,
} from '@lvl/proof-model';
import {
  BridgeHttpError,
  LeanBridgeClient,
  type BridgeLogRecord,
  type AiStatusResponse,
  type MathlibStatusResponse,
} from './bridgeClient';
import { extractAiProofContext } from './aiContext';
import { SettingsModal } from './components/SettingsModal';
import { AppUpdateBanner } from './components/AppUpdateBanner';
import { useAppUpdates } from './useAppUpdates';
import { openReleasePage } from './releasePage';
import { GuidedWorkflow, type GuidedWorkflowContext } from './components/GuidedWorkflow';
import { OnboardingTour } from './components/OnboardingTour';
import {
  ScreenTour,
  ScreenTourPrompt,
  STORAGE_SCREEN_TOUR_PROMPTS_KEY,
  readSeenScreens,
  writeSeenScreens,
} from './components/ScreenTour';
import { DocsView } from './components/DocsView';
import { GuidesView } from './components/GuidesView';
import { LearnView } from './components/LearnView';
import {
  ExplorerView,
  listTargets,
  type ExplorerLevel,
  type ExplorerMapView,
  type ExplorerPresentation,
  type ExplorerSyncState,
} from './components/ExplorerView';
import { MathlibLibraryView } from './components/MathlibLibraryView';
import { projectCockpit, type MathlibCatalogEntry } from '@lvl/proof-model';
import { useFlowDependencies } from './useFlowDependencies';
import { useAnalysisJournal } from './useAnalysisJournal';
import { useFileObservations } from './useFileObservations';
import { useLeanWidgets } from './useLeanWidgets';
import { projectMapRevision, useProjectGraph } from './useProjectGraph';
import { useValidationFlow, type FlowTarget, type LeanSyncPoint } from './useValidationFlow';
import { TopHeader, type ActivePage } from './components/TopHeader';
import { WelcomeScreen } from './components/WelcomeScreen';
import { WorkbenchView } from './components/WorkbenchView';
import type { NewFileError } from './components/NewProjectFileForm';
import { CreateProjectCard } from './components/CreateProjectCard';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';
import { WorkspaceTrustModal } from './components/WorkspaceTrustModal';
import { UnsavedChangesModal } from './components/UnsavedChangesModal';

const STORAGE_LOCALE_KEY = 'lvl.locale';
const STORAGE_THEME_KEY = 'lvl.theme';
/** Stores '1' when the user chose to show the guided workflow panel. */
export const STORAGE_GUIDED_WORKFLOW_KEY = 'lvl.guidedWorkflow.visible';
export const STORAGE_EXPLORER_PRESENTATION_KEY = 'lvl.explorer.presentation';

/** A Mathlib declaration to import: a catalog entry, or any name from the search. */
type MathlibImport = Pick<MathlibCatalogEntry, 'id'> & { example?: string };
export const VERIFICATION_INACTIVITY_MS = 3 * 60 * 1000;
export const VERIFICATION_MAX_TOTAL_MS = 10 * 60 * 1000;
/** Typing pause before the explorer sends an edit to Lean. */
export const EXPLORER_SYNC_DELAY_MS = 700;
const BRIDGE_RETRY_MS = 2000;

export interface FileProgressSummary {
  isProcessing: boolean;
  info: { currentLine: number; totalLines: number; activeRanges: number } | null;
  signature: string;
}

/**
 * Summarizes Lean's `$/lean/fileProgress` processing ranges into a deterministic
 * progress signature. Entries with `kind === 2` represent fatal stops and are
 * treated as finished so the UI spinner never hangs on a crashed worker.
 */
export function summarizeFileProgress(
  processing: Array<{
    range: {
      start: { line: number; character: number };
      end: { line: number; character: number };
    };
    kind?: 1 | 2;
  }>,
  totalLines: number,
): FileProgressSummary {
  const active = processing.filter((item) => item.kind !== 2);
  if (active.length === 0) {
    return { isProcessing: false, info: null, signature: '' };
  }
  const safeTotal = Math.max(1, totalLines);
  const minStartLine = Math.min(...active.map((item) => Math.max(0, item.range.start.line)));
  const currentLine = Math.min(minStartLine + 1, safeTotal);
  const signature = active
    .map(
      (item) =>
        `${item.range.start.line}:${item.range.start.character}-${item.range.end.line}:${item.range.end.character}:${item.kind ?? 1}`,
    )
    .sort()
    .join('|');
  return {
    isProcessing: true,
    info: { currentLine, totalLines: safeTotal, activeRanges: active.length },
    signature,
  };
}

function firstNonWhitespaceCol(content: string, lineIndex: number): number {
  const lines = content.split('\n');
  const raw = lines[lineIndex] ?? '';
  const idx = raw.search(/\S/);
  return idx >= 0 ? idx : 0;
}

export function collectTimelinePositions(
  content: string,
  fallbackPos: DocumentPosition,
  range?: DocumentRange,
) {
  const lines = content.split('\n');
  const startLine = range ? Math.max(0, range.start.line) : 0;
  const endLine = range ? Math.min(lines.length - 1, range.end.line) : lines.length - 1;
  const positions: Array<{ line: number; character: number }> = [];
  let insideTacticBlock = !range;
  let inBlockComment = false;

  for (let idx = startLine; idx <= endLine && positions.length < 25; idx += 1) {
    const raw = lines[idx] ?? '';
    const trimmed = raw.trim();
    if (inBlockComment) {
      if (trimmed.includes('-/')) {
        inBlockComment = false;
      }
      continue;
    }
    if (trimmed.startsWith('/-')) {
      if (!trimmed.includes('-/')) {
        inBlockComment = true;
      }
      continue;
    }
    if (!trimmed || trimmed.startsWith('--')) {
      continue;
    }
    if (
      trimmed.startsWith('import ') ||
      trimmed.startsWith('namespace ') ||
      trimmed.startsWith('end ') ||
      trimmed.startsWith('section ')
    ) {
      continue;
    }

    if (!insideTacticBlock) {
      // Skip theorem/lemma signature lines up to `by`. Only include the `by` line
      // itself if an inline tactic immediately follows `by` on the same line.
      const byInlineMatch = /\bby\s+(.+)$/.exec(trimmed);
      if (byInlineMatch && byInlineMatch[1] && !byInlineMatch[1].trim().startsWith('--')) {
        insideTacticBlock = true;
        positions.push({ line: idx, character: raw.length });
      } else if (/(?::=\s*by|^by|\sby)(?:\s*--.*)?$/.test(trimmed)) {
        insideTacticBlock = true;
      }
      continue;
    }

    positions.push({ line: idx, character: raw.length });
  }
  return positions.length > 0 ? positions : [fallbackPos];
}

function toSyncPoint(sessionId: string, document: Document): LeanSyncPoint {
  return {
    sessionId,
    relativePath: document.relativePath,
    uri: document.uri,
    version: document.version,
    content: document.content,
  };
}

/** Calls a command of the desktop shell; does nothing in a browser. */
function tauriInvoke(command: string, args?: Record<string, unknown>): Promise<unknown> {
  const internals = (
    window as unknown as {
      __TAURI_INTERNALS__?: { invoke: (cmd: string, args?: unknown) => Promise<unknown> };
    }
  ).__TAURI_INTERNALS__;
  return internals ? internals.invoke(command, args).catch(() => undefined) : Promise.resolve();
}

export function App() {
  const [locale, setLocale] = useState<SupportedLocale>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_LOCALE_KEY);
      return saved === 'en' ? 'en' : 'fr';
    } catch {
      return 'fr';
    }
  });

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_THEME_KEY);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  // The guided workflow panel is hidden unless the user turned it on in the settings.
  const [guidedWorkflowVisible, setGuidedWorkflowVisible] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(STORAGE_GUIDED_WORKFLOW_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_GUIDED_WORKFLOW_KEY, guidedWorkflowVisible ? '1' : '0');
    } catch {
      // Ignore storage error
    }
  }, [guidedWorkflowVisible]);

  const [activePage, setActivePage] = useState<ActivePage>('welcome');
  // Glossary entry to show when the Documentation page opens from a link.
  const [glossaryFocus, setGlossaryFocus] = useState<{ id: string; at: number } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(() => {
    try {
      return window.localStorage.getItem('lvl.onboarding.seen') !== '1';
    } catch {
      return false;
    }
  });

  // Contextual help: one short tour per screen, offered on its first visit.
  const [screenTourOpen, setScreenTourOpen] = useState(false);
  const [seenScreens, setSeenScreens] = useState<ActivePage[]>(() => readSeenScreens());
  const [screenTourPrompts, setScreenTourPrompts] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(STORAGE_SCREEN_TOUR_PROMPTS_KEY) !== '0';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_SCREEN_TOUR_PROMPTS_KEY, screenTourPrompts ? '1' : '0');
    } catch {
      // Ignore storage error
    }
  }, [screenTourPrompts]);

  const markScreenSeen = useCallback((page: ActivePage) => {
    setSeenScreens((prev) => {
      if (prev.includes(page)) {
        return prev;
      }
      const next = [...prev, page];
      writeSeenScreens(next);
      return next;
    });
  }, []);

  const resetScreenTours = useCallback(() => {
    setSeenScreens([]);
    writeSeenScreens([]);
  }, []);

  // A tour belongs to the screen it was started on.
  useEffect(() => {
    setScreenTourOpen(false);
  }, [activePage]);

  const closeTour = useCallback(() => {
    setTourOpen(false);
    // The full tour starts on the welcome screen: do not offer it again there.
    markScreenSeen('welcome');
    try {
      window.localStorage.setItem('lvl.onboarding.seen', '1');
    } catch {
      // Storage may be unavailable; the tour can still be reopened from the toolbar.
    }
  }, [markScreenSeen]);

  const bridge = useMemo(() => {
    // Inside the Tauri webview the app origin cannot serve /api/bridge: the
    // desktop shell spawns the bridge on its own loopback port instead.
    const inTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
    return new LeanBridgeClient(inTauri ? 'http://127.0.0.1:43120/api/bridge' : '/api/bridge');
  }, []);
  const t = useMemo(() => getDictionary(locale), [locale]);
  const appUpdates = useAppUpdates();
  const [releasePageError, setReleasePageError] = useState(false);
  const handleOpenReleasePage = useCallback(async () => {
    setReleasePageError(false);
    try {
      await openReleasePage();
    } catch {
      setReleasePageError(true);
    }
  }, []);

  const [bridgeAvailable, setBridgeAvailable] = useState(false);
  const [environment, setEnvironment] = useState<LeanEnvironment | null>(null);
  const [checkingEnv, setCheckingEnv] = useState(false);
  // No answer yet from the first check: the page says nothing is missing or present.
  const [envChecked, setEnvChecked] = useState(false);
  const [connectionState, setConnectionState] = useState<EngineConnectionState>('starting');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [session, setSession] = useState<LeanSession | null>(null);

  const [project, setProject] = useState<Project | null>(null);
  const [availableProjects, setAvailableProjects] = useState<Project[]>([]);
  const [activeDocument, setActiveDocument] = useState<Document | null>(null);
  const [editorContent, setEditorContent] = useState('');
  const [cursorPos, setCursorPos] = useState<DocumentPosition>({ line: 0, character: 0 });
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [declarations, setDeclarations] = useState<DocumentDeclaration[]>([]);
  const [selectedDeclarationId, setSelectedDeclarationId] = useState<string | null>(null);
  const [proofSnapshot, setProofSnapshot] = useState<ProofSnapshot | null>(null);
  const [proofTimeline, setProofTimeline] = useState<ProofTimeline | null>(null);
  const [inspectedSubexpr, setInspectedSubexpr] = useState<SubexprPopupInfo | null>(null);
  const [isInspectingSubexpr, setIsInspectingSubexpr] = useState(false);
  const [subexprUnavailable, setSubexprUnavailable] = useState(false);
  const [isFileProcessing, setIsFileProcessing] = useState(false);
  const [fileProgressInfo, setFileProgressInfo] = useState<{
    currentLine: number;
    totalLines: number;
    activeRanges: number;
  } | null>(null);

  const [mathlibStatus, setMathlibStatus] = useState<MathlibStatusResponse | null>(null);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [pendingMathlibImport, setPendingMathlibImport] = useState<MathlibImport | null>(null);
  // Project-relative file to open once the mathlib-demo project is inspected.
  const [pendingMathlibFile, setPendingMathlibFile] = useState<string | null>(null);
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [logs, setLogs] = useState<BridgeLogRecord[]>([]);
  // Text of the open file as it is on disk: read when the file is opened,
  // replaced when it is saved. The editor differs from it until saved.
  const [savedFile, setSavedFile] = useState<{
    rootPath: string;
    relativePath: string;
    content: string;
  } | null>(null);
  // A theorem the library just added to the editor, not saved yet.
  const [importNotice, setImportNotice] = useState<{ name: string; file: string } | null>(null);
  // Question asked before an action that would drop unsaved changes.
  const [leavePrompt, setLeavePrompt] = useState<{
    closing: boolean;
    resolve: (go: boolean) => void;
  } | null>(null);

  const [trustModalOpen, setTrustModalOpen] = useState(false);
  const [pendingTrustProject, setPendingTrustProject] = useState<Project | null>(null);

  const [aiStatus, setAiStatus] = useState<AiStatusResponse | null>(null);
  const [aiExplanation, setAiExplanation] = useState<Explanation | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // What Lean holds, as opposed to what the editor shows. Null until a document
  // has been opened in the current session.
  const [leanSync, setLeanSync] = useState<LeanSyncPoint | null>(null);
  const [explorerTarget, setExplorerTarget] = useState<FlowTarget | null>(null);
  const [explorerLevel, setExplorerLevel] = useState<ExplorerLevel>('element');
  const [explorerPresentation, setExplorerPresentation] = useState<ExplorerPresentation>(() => {
    try {
      return window.localStorage.getItem(STORAGE_EXPLORER_PRESENTATION_KEY) === 'cockpit'
        ? 'cockpit'
        : 'maps';
    } catch {
      return 'maps';
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_EXPLORER_PRESENTATION_KEY, explorerPresentation);
    } catch {
      // Not kept: the choice lasts for the session.
    }
  }, [explorerPresentation]);
  /** The cockpit reads the map of the declaration, whatever level was last chosen. */
  const explorerViewLevel: ExplorerLevel =
    explorerPresentation === 'cockpit' ? 'element' : explorerLevel;
  /** Document whose header Lean could not read, or whose imports it could not load. */
  const [headerFailedSync, setHeaderFailedSync] = useState<LeanSyncPoint | null>(null);
  const [explorerSyncError, setExplorerSyncError] = useState<{
    content: string;
    message: string;
  } | null>(null);
  const [pendingDocumentOps, setPendingDocumentOps] = useState(0);
  const isSyncing = pendingDocumentOps > 0;
  const [bridgeLost, setBridgeLost] = useState(false);
  const [streamGeneration, setStreamGeneration] = useState(0);
  const [explorerMapViews] = useState(() => new Map<string, ExplorerMapView>());

  const activeDocumentRef = useRef<Document | null>(null);
  activeDocumentRef.current = activeDocument;
  const sessionRef = useRef<LeanSession | null>(null);
  sessionRef.current = session;
  const environmentRef = useRef<LeanEnvironment | null>(null);
  environmentRef.current = environment;
  const leanSyncRef = useRef<LeanSyncPoint | null>(null);
  leanSyncRef.current = leanSync;
  // Opening or updating a document in Lean. Counted rather than flagged: a
  // file can be selected while the previous one is still being opened.
  const pendingDocumentOpsRef = useRef(0);
  const trackDocumentOp = useCallback(<T,>(operation: Promise<T>): Promise<T> => {
    setPendingDocumentOps((pendingDocumentOpsRef.current += 1));
    return operation.finally(() => setPendingDocumentOps((pendingDocumentOpsRef.current -= 1)));
  }, []);
  // Last verdict streamed by the bridge. It can overtake the HTTP answer that
  // carries the document, or an answer computed before Lean finished.
  const streamedVerdictRef = useRef<{
    sessionId: string;
    verification: VerificationResult;
  } | null>(null);
  const latestVerdict = useCallback(
    (sessionId: string, answered: VerificationResult): VerificationResult => {
      const streamed = streamedVerdictRef.current;
      return streamed?.sessionId === sessionId &&
        streamed.verification.documentUri === answered.documentUri &&
        streamed.verification.documentVersion === answered.documentVersion
        ? streamed.verification
        : answered;
    },
    [],
  );
  const editorContentRef = useRef<string>('');
  editorContentRef.current = editorContent;
  const hasUnsyncedEditsRef = useRef(false);
  const fileOpSeqRef = useRef(0);
  const proofQuerySeqRef = useRef(0);
  const timelineSeqRef = useRef(0);
  const subexprSeqRef = useRef(0);
  // Bounds the "Vérification Lean en cours" spinner: resets when Lean emits
  // advancing `$/lean/fileProgress` updates (up to VERIFICATION_MAX_TOTAL_MS)
  // and fires after VERIFICATION_INACTIVITY_MS of silence/stagnation.
  const verificationWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const verificationStartedAtRef = useRef<number | null>(null);
  const lastFileProgressSigRef = useRef<string | null>(null);
  const clearVerificationWatchdog = useCallback(() => {
    if (verificationWatchdogRef.current) {
      clearTimeout(verificationWatchdogRef.current);
      verificationWatchdogRef.current = null;
    }
    verificationStartedAtRef.current = null;
    lastFileProgressSigRef.current = null;
  }, []);
  const scheduleVerificationTimeout = useCallback(
    (delayMs: number) => {
      if (verificationWatchdogRef.current) {
        clearTimeout(verificationWatchdogRef.current);
      }
      verificationWatchdogRef.current = setTimeout(
        () => {
          verificationWatchdogRef.current = null;
          verificationStartedAtRef.current = null;
          lastFileProgressSigRef.current = null;
          setIsFileProcessing(false);
          setFileProgressInfo(null);
          setConnectionError(t.verification.timeoutNotice);
        },
        Math.max(0, delayMs),
      );
    },
    [t],
  );
  const armVerificationWatchdog = useCallback(() => {
    clearVerificationWatchdog();
    verificationStartedAtRef.current = Date.now();
    scheduleVerificationTimeout(VERIFICATION_INACTIVITY_MS);
  }, [clearVerificationWatchdog, scheduleVerificationTimeout]);
  const refreshVerificationWatchdogOnProgress = useCallback(
    (signature: string) => {
      if (verificationStartedAtRef.current === null) {
        return;
      }
      if (signature === lastFileProgressSigRef.current) {
        return;
      }
      lastFileProgressSigRef.current = signature;
      const elapsed = Date.now() - verificationStartedAtRef.current;
      const remainingCap = VERIFICATION_MAX_TOTAL_MS - elapsed;
      if (remainingCap <= 0) {
        clearVerificationWatchdog();
        setIsFileProcessing(false);
        setFileProgressInfo(null);
        setConnectionError(t.verification.timeoutNotice);
        return;
      }
      scheduleVerificationTimeout(Math.min(VERIFICATION_INACTIVITY_MS, remainingCap));
    },
    [clearVerificationWatchdog, scheduleVerificationTimeout, t],
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    // Native scrollbars, lists and form controls follow the theme too.
    root.style.colorScheme = theme;
    try {
      window.localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_LOCALE_KEY, locale);
    } catch {
      // Ignore storage error
    }
  }, [locale]);

  const refreshLogs = useCallback(async () => {
    try {
      const entries = await bridge.getLogs();
      setLogs(entries);
    } catch {
      // Bridge might be unavailable
    }
  }, [bridge]);

  const refreshEnvironment = useCallback(
    async (bootRetries = 0) => {
      setCheckingEnv(true);
      setConnectionError(null);
      if (!sessionRef.current && bootRetries > 0) {
        setConnectionState('starting');
      }
      try {
        let healthy = await bridge.checkHealth();
        // The desktop shell spawns the bridge asynchronously: give it time to
        // boot before giving up, otherwise the UI stays stuck with no environment.
        for (let attempt = 0; !healthy && attempt < bootRetries; attempt += 1) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          healthy = await bridge.checkHealth();
        }
        setBridgeAvailable(healthy);
        if (!healthy) {
          setConnectionState('unavailable');
          setEnvironment(null);
          return;
        }
        const env = await bridge.getEnvironment();
        setEnvironment(env);
        if (!sessionRef.current) {
          setConnectionState(env.lean.installed ? 'ready' : 'not_installed');
        }
        await refreshLogs();
      } catch (err) {
        setBridgeAvailable(false);
        setConnectionState('error');
        setConnectionError(err instanceof Error ? err.message : 'Environment check failed');
      } finally {
        setCheckingEnv(false);
        setEnvChecked(true);
      }
    },
    [bridge, refreshLogs],
  );

  useEffect(() => {
    const inTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
    void refreshEnvironment(inTauri ? 10 : 0);
  }, [refreshEnvironment]);

  const refreshAvailableProjects = useCallback(async () => {
    try {
      setAvailableProjects(await bridge.listProjects());
    } catch {
      setAvailableProjects([]);
    }
  }, [bridge]);

  useEffect(() => {
    if (bridgeAvailable) {
      void refreshAvailableProjects();
    }
  }, [bridgeAvailable, refreshAvailableProjects]);

  const handleSessionLost = useCallback(() => {
    setSession(null);
    setLeanSync(null);
    setIsFileProcessing(false);
    setFileProgressInfo(null);
    clearVerificationWatchdog();
    setConnectionState(environmentRef.current?.lean.installed ? 'ready' : 'not_installed');
    // Without a session nothing is confirmed by Lean any more.
    const doc = activeDocumentRef.current;
    if (doc) {
      setVerification(
        deriveVerificationResultFromDiagnostics({
          documentUri: doc.uri,
          documentVersion: doc.version,
          diagnostics: [],
          leanConnected: false,
          hasReceivedLspDiagnostics: false,
        }),
      );
    }
  }, [clearVerificationWatchdog]);

  const handleBridgeConnectionLost = useCallback(async () => {
    // A dropped stream does not mean a dead bridge: only its health tells.
    if (await bridge.checkHealth()) {
      setStreamGeneration((generation) => generation + 1);
      return;
    }
    setBridgeLost(true);
    setBridgeAvailable(false);
    handleSessionLost();
    setConnectionState('unavailable');
  }, [bridge, handleSessionLost]);

  // Lean itself is never restarted silently: reconnecting stays a user action.
  useEffect(() => {
    if (!bridgeLost) {
      return;
    }
    let checking = false;
    const timer = window.setInterval(() => {
      if (checking) {
        return;
      }
      checking = true;
      void bridge
        .checkHealth()
        .then(async (healthy) => {
          if (healthy) {
            setBridgeLost(false);
            await refreshEnvironment();
          }
        })
        .finally(() => {
          checking = false;
        });
    }, BRIDGE_RETRY_MS);
    return () => window.clearInterval(timer);
  }, [bridge, bridgeLost, refreshEnvironment]);

  // Real-time WebSocket stream for diagnostics, fileProgress, session updates, and sanitized logs
  useEffect(() => {
    if (!bridgeAvailable) {
      return;
    }
    let cancelled = false;
    let disconnect: (() => void) | null = null;

    void bridge
      .connectEventStream({
        onVerification: (payload) => {
          streamedVerdictRef.current = payload;
          const currentDoc = activeDocumentRef.current;
          if (
            payload.sessionId !== sessionRef.current?.id ||
            payload.verification.documentUri !== currentDoc?.uri ||
            payload.verification.documentVersion !== currentDoc.version ||
            hasUnsyncedEditsRef.current
          ) {
            return;
          }
          setVerification(payload.verification);
          setIsFileProcessing(false);
          setFileProgressInfo(null);
          clearVerificationWatchdog();
        },
        onActiveSessions: (sessionIds) => {
          const current = sessionRef.current;
          if (current && streamGeneration > 0 && !sessionIds.includes(current.id)) {
            handleSessionLost();
          }
        },
        onDiagnostics: (payload) => {
          const streamed = streamedVerdictRef.current;
          if (
            streamed?.sessionId === payload.sessionId &&
            streamed.verification.documentUri === payload.uri
          ) {
            streamedVerdictRef.current = null; // Another verdict will follow.
          }
          const currentDoc = activeDocumentRef.current;
          if (!currentDoc || payload.uri !== currentDoc.uri || hasUnsyncedEditsRef.current) {
            return;
          }
          if (
            payload.version !== undefined &&
            payload.version !== null &&
            payload.version !== currentDoc.version
          ) {
            return;
          }
          if (
            payload.diagnostics.some(
              (d) => d.documentVersion !== null && d.documentVersion !== currentDoc.version,
            )
          ) {
            return;
          }
          setDiagnostics(payload.diagnostics);
          // A batch may confirm an error, never its absence: the first one is
          // always empty. `onVerification` brings the final verdict.
          setVerification(
            deriveVerificationResultFromDiagnostics({
              documentUri: currentDoc.uri,
              documentVersion: currentDoc.version,
              diagnosticVersion: payload.version ?? null,
              diagnostics: payload.diagnostics,
              leanConnected: Boolean(sessionRef.current),
              hasReceivedLspDiagnostics: true,
            }),
          );
        },
        onFileProgress: (payload) => {
          const currentDoc = activeDocumentRef.current;
          if (!currentDoc || payload.progress.textDocument.uri !== currentDoc.uri) {
            return;
          }
          if (
            typeof payload.progress.textDocument.version === 'number' &&
            payload.progress.textDocument.version < currentDoc.version
          ) {
            return;
          }
          const totalLines = editorContentRef.current.split('\n').length;
          const summary = summarizeFileProgress(payload.progress.processing, totalLines);
          setIsFileProcessing(summary.isProcessing);
          setFileProgressInfo(summary.info);
          if (!summary.isProcessing) {
            clearVerificationWatchdog();
          } else {
            refreshVerificationWatchdogOnProgress(summary.signature);
          }
        },
        onLog: (entry) => {
          setLogs((prev) => {
            if (prev.some((item) => item.id === entry.id)) {
              return prev;
            }
            return [...prev.slice(-199), entry];
          });
        },
        onSessionChanged: (updatedSession) => {
          const current = sessionRef.current;
          if (!current || updatedSession.id !== current.id) {
            return;
          }
          if (updatedSession.state === 'stopped' || updatedSession.state === 'error') {
            handleSessionLost();
          } else {
            setSession(updatedSession);
          }
        },
        onConnectionLost: () => void handleBridgeConnectionLost(),
      })
      .then((fn) => {
        if (cancelled) {
          fn();
        } else {
          disconnect = fn;
        }
      })
      .catch(() => {
        // Bridge WebSocket unavailable in isolated/test environments
      });

    return () => {
      cancelled = true;
      disconnect?.();
    };
  }, [
    bridge,
    bridgeAvailable,
    clearVerificationWatchdog,
    handleBridgeConnectionLost,
    handleSessionLost,
    refreshVerificationWatchdogOnProgress,
    streamGeneration,
  ]);

  const selectFile = useCallback(
    async (proj: Project, relativePath: string, activeSession: LeanSession | null) => {
      const seq = ++fileOpSeqRef.current;
      proofQuerySeqRef.current += 1;
      timelineSeqRef.current += 1;
      subexprSeqRef.current += 1;
      hasUnsyncedEditsRef.current = false;
      setProofTimeline(null);
      setDeclarations([]);
      setSelectedDeclarationId(null);
      setInspectedSubexpr(null);
      setSubexprUnavailable(false);
      setIsFileProcessing(false);
      setFileProgressInfo(null);
      setLeanSync(null);
      setExplorerSyncError(null);
      clearVerificationWatchdog();
      try {
        if (activeSession) {
          const res = await trackDocumentOp(bridge.openDocument(activeSession.id, relativePath));
          if (seq !== fileOpSeqRef.current) {
            return;
          }
          setActiveDocument(res.document);
          setEditorContent(res.document.content);
          setSavedFile({ rootPath: proj.rootPath, relativePath, content: res.document.content });
          setImportNotice(null);
          setLeanSync(toSyncPoint(activeSession.id, res.document));
          setDiagnostics(res.diagnostics);
          setVerification(latestVerdict(activeSession.id, res.verification));
          const proof = await bridge.getProofState(activeSession.id, relativePath, 0, 0);
          if (seq !== fileOpSeqRef.current) {
            return;
          }
          setProofSnapshot(proof.snapshot);
          try {
            // The LSP is often still indexing right after a session start:
            // documentSymbol returns empty until then. Retry briefly.
            let symbols = await bridge.getDocumentSymbols(activeSession.id, relativePath);
            for (let attempt = 0; attempt < 3 && symbols.length === 0; attempt++) {
              if (seq !== fileOpSeqRef.current) {
                return;
              }
              await new Promise((resolve) => setTimeout(resolve, 3_000));
              if (seq !== fileOpSeqRef.current) {
                return;
              }
              symbols = await bridge.getDocumentSymbols(activeSession.id, relativePath);
            }
            if (seq === fileOpSeqRef.current) {
              setDeclarations(symbols);
            }
          } catch {
            if (seq === fileOpSeqRef.current) {
              setDeclarations([]);
            }
          }
          await refreshLogs();
        } else {
          const doc = await trackDocumentOp(bridge.readProjectFile(proj.rootPath, relativePath));
          if (seq !== fileOpSeqRef.current) {
            return;
          }
          setActiveDocument(doc);
          setEditorContent(doc.content);
          setSavedFile({ rootPath: proj.rootPath, relativePath, content: doc.content });
          setImportNotice(null);
          setDiagnostics([]);
          setProofSnapshot(
            createUnavailableProofSnapshot({
              documentUri: doc.uri,
              documentVersion: doc.version,
              position: { line: 0, character: 0 },
            }),
          );
          setProofTimeline(
            createUnavailableProofTimeline({
              documentUri: doc.uri,
              documentVersion: doc.version,
            }),
          );
          setVerification(
            deriveVerificationResultFromDiagnostics({
              documentUri: doc.uri,
              documentVersion: doc.version,
              diagnostics: [],
              leanConnected: false,
              hasReceivedLspDiagnostics: false,
            }),
          );
        }
        if (seq === fileOpSeqRef.current) {
          setCursorPos({ line: 0, character: 0 });
        }
      } catch (err) {
        if (seq === fileOpSeqRef.current) {
          setConnectionError(err instanceof Error ? err.message : 'Failed to open file');
        }
      }
    },
    [bridge, clearVerificationWatchdog, latestVerdict, refreshLogs, trackDocumentOp],
  );

  const handleOpenDemoProject = useCallback(
    async (initialFile = 'Phase0Demo.lean') => {
      setConnectionError(null);
      try {
        const projects = await bridge.listProjects();
        const demo = projects[0] ?? null;
        if (!demo) {
          setConnectionError('Isolated demo project not found on disk.');
          return;
        }
        setProject(demo);
        const preferredFile =
          demo.files.find((f) => f.relativePath === initialFile) ??
          demo.files.find((f) => f.extension === '.lean');
        if (preferredFile) {
          await selectFile(demo, preferredFile.relativePath, session);
        }
        await refreshLogs();
      } catch (err) {
        setConnectionError(err instanceof Error ? err.message : 'Unable to open demo project');
      }
    },
    [bridge, refreshLogs, selectFile, session],
  );

  const handleInspectExternalProject = useCallback(
    async (projectPath: string) => {
      const seq = ++fileOpSeqRef.current;
      proofQuerySeqRef.current += 1;
      timelineSeqRef.current += 1;
      subexprSeqRef.current += 1;
      setConnectionError(null);
      try {
        if (session) {
          setConnectionState('disconnecting');
          try {
            await bridge.stopSession(session.id);
          } catch {
            // Ignore stop error before switching workspace
          }
          if (seq !== fileOpSeqRef.current) {
            return;
          }
          setSession(null);
          setConnectionState(environment?.lean.installed ? 'ready' : 'not_installed');
        }

        const inspected = await bridge.inspectProject(projectPath);
        if (seq !== fileOpSeqRef.current) {
          return;
        }
        setProject(inspected);
        const firstLean = inspected.files.find((f) => f.extension === '.lean');
        if (firstLean) {
          await selectFile(inspected, firstLean.relativePath, null);
        } else {
          setActiveDocument(null);
          setEditorContent('');
          setDiagnostics([]);
          setProofSnapshot(null);
          setProofTimeline(null);
          setVerification(null);
        }
        if (inspected.trustStatus === 'untrusted') {
          setPendingTrustProject(inspected);
          setTrustModalOpen(true);
        }
        await refreshLogs();
      } catch (err) {
        if (seq === fileOpSeqRef.current) {
          setConnectionError(err instanceof Error ? err.message : 'Unable to inspect project path');
        }
      }
    },
    [bridge, environment, refreshLogs, selectFile, session],
  );

  const handleApproveTrust = useCallback(async () => {
    if (!pendingTrustProject) {
      return;
    }
    try {
      const trusted = await bridge.trustProject(pendingTrustProject.rootPath);
      setProject((prev) => (prev && prev.rootPath === trusted.rootPath ? trusted : prev));
      setTrustModalOpen(false);
      setPendingTrustProject(null);
      setConnectionError(null);
      await refreshLogs();
    } catch (err) {
      setTrustModalOpen(false);
      setConnectionError(err instanceof Error ? err.message : 'Unable to approve workspace trust');
    }
  }, [bridge, pendingTrustProject, refreshLogs]);

  const handleCloseProject = useCallback(async () => {
    fileOpSeqRef.current += 1;
    proofQuerySeqRef.current += 1;
    timelineSeqRef.current += 1;
    subexprSeqRef.current += 1;
    hasUnsyncedEditsRef.current = false;
    if (session) {
      setConnectionState('disconnecting');
      try {
        await bridge.stopSession(session.id);
      } catch {
        // Ignore stop error on close
      }
      setSession(null);
      setConnectionState(environment?.lean.installed ? 'ready' : 'not_installed');
    }
    setProject(null);
    setActiveDocument(null);
    setEditorContent('');
    setSavedFile(null);
    setImportNotice(null);
    setDiagnostics([]);
    setDeclarations([]);
    setSelectedDeclarationId(null);
    setProofSnapshot(null);
    setProofTimeline(null);
    setInspectedSubexpr(null);
    setSubexprUnavailable(false);
    setIsFileProcessing(false);
    setFileProgressInfo(null);
    clearVerificationWatchdog();
    setVerification(null);
  }, [bridge, clearVerificationWatchdog, environment, session]);

  const handleRenameProject = useCallback(
    async (newName: string) => {
      if (!project) {
        return;
      }
      setConnectionError(null);
      // The bridge refuses renaming while a session is active on this project.
      if (session) {
        setConnectionState('disconnecting');
        try {
          await bridge.stopSession(session.id);
        } catch {
          // Ignore stop error before renaming
        }
        setSession(null);
        setIsFileProcessing(false);
        setFileProgressInfo(null);
        clearVerificationWatchdog();
        setConnectionState(environment?.lean.installed ? 'ready' : 'not_installed');
      }
      try {
        const renamed = await bridge.renameProject(project.rootPath, newName);
        setProject(renamed);
        setActiveDocument(null);
        setEditorContent('');
        setDiagnostics([]);
        setDeclarations([]);
        setSelectedDeclarationId(null);
        setProofSnapshot(null);
        setProofTimeline(null);
        setVerification(null);
        await refreshAvailableProjects();
        await refreshLogs();
      } catch (err) {
        setConnectionError(err instanceof Error ? err.message : 'Unable to rename project');
      }
    },
    [
      bridge,
      clearVerificationWatchdog,
      environment,
      project,
      refreshAvailableProjects,
      refreshLogs,
      session,
    ],
  );

  const handleDeleteProject = useCallback(async () => {
    if (!project) {
      return;
    }
    setConnectionError(null);
    // The bridge refuses deletion while a session is active: stop it first.
    if (session) {
      setConnectionState('disconnecting');
      try {
        await bridge.stopSession(session.id);
      } catch {
        // Ignore stop error before deletion
      }
      setSession(null);
      setConnectionState(environment?.lean.installed ? 'ready' : 'not_installed');
    }
    try {
      await bridge.deleteProject(project.rootPath);
      await handleCloseProject();
      await refreshAvailableProjects();
      await refreshLogs();
    } catch (err) {
      setConnectionError(err instanceof Error ? err.message : 'Unable to delete project');
      setConnectionState(environment?.lean.installed ? 'ready' : 'not_installed');
    }
  }, [
    bridge,
    environment,
    handleCloseProject,
    project,
    refreshAvailableProjects,
    refreshLogs,
    session,
  ]);

  /** Writes the editor text to the file; true once it is on disk. */
  const handleSaveDocument = useCallback(async (): Promise<boolean> => {
    if (!project || !activeDocument || project.isIsolatedDemo) {
      return false;
    }
    setConnectionError(null);
    const content = editorContent;
    try {
      const saved = await bridge.saveProjectFile(
        project.rootPath,
        activeDocument.relativePath,
        content,
      );
      setActiveDocument((prev) =>
        prev && prev.relativePath === saved.relativePath
          ? { ...saved, version: prev.version, isDirty: false }
          : prev,
      );
      setSavedFile({ rootPath: project.rootPath, relativePath: saved.relativePath, content });
      setImportNotice(null);
      // The file list shows the size on disk: it changes with the save.
      const sizeBytes = new TextEncoder().encode(content).length;
      setProject((prev) =>
        prev && prev.rootPath === project.rootPath
          ? {
              ...prev,
              files: prev.files.map((file) =>
                file.relativePath === saved.relativePath ? { ...file, sizeBytes } : file,
              ),
            }
          : prev,
      );
      await refreshAvailableProjects();
      await refreshLogs();
      return true;
    } catch (err) {
      setConnectionError(err instanceof Error ? err.message : 'Unable to save file');
      return false;
    }
  }, [activeDocument, bridge, editorContent, project, refreshAvailableProjects, refreshLogs]);

  const hasUnsavedChanges = Boolean(
    project &&
    activeDocument &&
    savedFile &&
    savedFile.rootPath === project.rootPath &&
    savedFile.relativePath === activeDocument.relativePath &&
    savedFile.content !== editorContent,
  );
  const hasUnsavedChangesRef = useRef(false);
  hasUnsavedChangesRef.current = hasUnsavedChanges;

  // Text found on disk that differs from what the open file was when read or saved:
  // another program changed it. Checked when the window comes back, then every 5 s.
  const [diskChange, setDiskChange] = useState<{
    rootPath: string;
    relativePath: string;
    content: string;
  } | null>(null);
  const watchedPath = project && activeDocument ? activeDocument.relativePath : null;
  useEffect(() => {
    if (!project || !watchedPath || !savedFile || savedFile.relativePath !== watchedPath) {
      setDiskChange(null);
      return;
    }
    const known = savedFile;
    let stopped = false;
    const check = () => {
      if (document.visibilityState === 'hidden') {
        return;
      }
      bridge
        .readProjectFile(project.rootPath, watchedPath)
        .then((doc) => {
          if (stopped) {
            return;
          }
          setDiskChange((previous) =>
            doc.content === known.content
              ? null
              : previous?.content === doc.content
                ? previous
                : { rootPath: project.rootPath, relativePath: watchedPath, content: doc.content },
          );
        })
        .catch(() => undefined); // Bridge away or file gone: other messages say so.
    };
    const timer = setInterval(check, 5000);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [bridge, project, savedFile, watchedPath]);
  const isDiskChanged = Boolean(
    diskChange &&
    project &&
    diskChange.rootPath === project.rootPath &&
    diskChange.relativePath === watchedPath,
  );
  /** Takes the disk's text as the saved one: the editor's own is then "not saved". */
  const keepEditorVersion = useCallback(() => {
    if (diskChange) {
      setSavedFile(diskChange);
      setDiskChange(null);
    }
  }, [diskChange]);

  /**
   * Resolves true when the action may replace the editor's text: nothing is
   * unsaved, or the user saved or chose to drop the changes.
   */
  const confirmLeaveDocument = useCallback(
    (closing = false): Promise<boolean> =>
      hasUnsavedChangesRef.current
        ? new Promise<boolean>((resolve) => setLeavePrompt({ closing, resolve }))
        : Promise.resolve(true),
    [],
  );
  const confirmLeaveRef = useRef(confirmLeaveDocument);
  confirmLeaveRef.current = confirmLeaveDocument;

  /** Runs an action that replaces the editor's text once the user agrees. */
  const guarded = useCallback(
    (action: () => unknown) => {
      void confirmLeaveDocument().then((go) => {
        if (go) void action();
      });
    },
    [confirmLeaveDocument],
  );

  /** Creates an empty Lean file in the open project, then opens it. */
  const handleCreateFile = useCallback(
    async (relativePath: string): Promise<NewFileError | null> => {
      if (!project) {
        return { message: 'No project is open.' };
      }
      try {
        await bridge.createProjectFile(project.rootPath, relativePath);
      } catch (err) {
        if (err instanceof BridgeHttpError) {
          if (err.code === 'FILE_EXISTS') return 'exists';
          if (err.code === 'FOLDER_NOT_FOUND') return 'folderMissing';
          if (err.code === 'INVALID_FILE_NAME') return 'invalid';
        }
        return { message: err instanceof Error ? err.message : 'Unable to create the file' };
      }
      // The file list comes from the bridge: read it again so the new file appears.
      const updated = await bridge.inspectProject(project.rootPath).catch(() => null);
      const target = updated ?? project;
      if (updated) setProject(updated);
      guarded(() => selectFile(target, relativePath, session));
      void refreshLogs();
      return null;
    },
    [bridge, guarded, project, refreshLogs, selectFile, session],
  );

  // A browser asks before leaving a page with unsaved changes.
  useEffect(() => {
    if (!hasUnsavedChanges || '__TAURI_INTERNALS__' in window) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedChanges]);

  // The desktop shell keeps the window open while there are unsaved changes
  // and asks the page (`lvl:close-requested`) what to do.
  useEffect(() => {
    void tauriInvoke('set_unsaved_changes', { unsaved: hasUnsavedChanges });
  }, [hasUnsavedChanges]);
  useEffect(() => {
    const onCloseRequested = () => {
      void confirmLeaveRef.current(true).then((go) => {
        if (go) void tauriInvoke('close_main_window');
      });
    };
    window.addEventListener('lvl:close-requested', onCloseRequested);
    return () => window.removeEventListener('lvl:close-requested', onCloseRequested);
  }, []);

  const handleConnectLean = useCallback(async () => {
    setConnectionError(null);
    // Connecting ONLY starts the LSP session: the guided workflow then
    // highlights the next step (open a project) instead of silently
    // performing the whole journey for the user.
    let targetProject = project;
    if (!targetProject) {
      const projects = await bridge.listProjects();
      targetProject = projects[0] ?? null;
    }
    if (!targetProject) {
      setConnectionState('error');
      setConnectionError('No authorized project selected.');
      return;
    }

    if (targetProject.trustStatus === 'untrusted') {
      setPendingTrustProject(targetProject);
      setTrustModalOpen(true);
      return;
    }

    if (!environment?.lean.installed) {
      setConnectionState('not_installed');
      setConnectionError(t.connectionStates.not_installed);
      return;
    }

    setConnectionState('connecting');
    try {
      const started = await bridge.startSession(targetProject.rootPath);
      setSession(started);
      setConnectionState('connected');
      await refreshLogs();
    } catch (err) {
      setSession(null);
      if (err instanceof BridgeHttpError && err.code === 'PROJECT_NOT_TRUSTED') {
        setConnectionState(environment?.lean.installed ? 'ready' : 'not_installed');
        setPendingTrustProject(targetProject);
        setTrustModalOpen(true);
      } else {
        setConnectionState('error');
        setConnectionError(err instanceof Error ? err.message : 'Failed to connect Lean LSP');
      }
      await refreshLogs();
    }
  }, [bridge, environment, project, refreshLogs, t.connectionStates.not_installed]);

  const handleDisconnectLean = useCallback(async () => {
    if (!session) {
      return;
    }
    setConnectionState('disconnecting');
    try {
      await bridge.stopSession(session.id);
    } finally {
      setSession(null);
      setDeclarations([]);
      setSelectedDeclarationId(null);
      setProofTimeline(null);
      setInspectedSubexpr(null);
      setSubexprUnavailable(false);
      setIsFileProcessing(false);
      setFileProgressInfo(null);
      clearVerificationWatchdog();
      setConnectionState(environment?.lean.installed ? 'ready' : 'not_installed');
      if (activeDocument) {
        setVerification(
          deriveVerificationResultFromDiagnostics({
            documentUri: activeDocument.uri,
            documentVersion: activeDocument.version,
            diagnostics: [],
            leanConnected: false,
            hasReceivedLspDiagnostics: false,
          }),
        );
      }
      await refreshLogs();
    }
  }, [activeDocument, bridge, clearVerificationWatchdog, environment, refreshLogs, session]);

  const syncDocumentContent = useCallback(
    async (content: string) => {
      if (!session || !activeDocument) {
        return;
      }
      const seq = ++fileOpSeqRef.current;
      const targetPath = activeDocument.relativePath;
      const nextVersion = activeDocument.version + 1;
      setExplorerSyncError(null);
      try {
        const res = await trackDocumentOp(
          bridge.updateDocument(session.id, targetPath, content, nextVersion),
        );
        if (seq !== fileOpSeqRef.current) {
          return;
        }
        setLeanSync(toSyncPoint(session.id, res.document));
        const editedDuringFlight = editorContentRef.current !== content;
        hasUnsyncedEditsRef.current = editedDuringFlight;
        setActiveDocument(res.document);
        setDiagnostics(res.diagnostics);
        const verdict = latestVerdict(session.id, res.verification);
        setVerification(
          editedDuringFlight
            ? deriveVerificationResultFromDiagnostics({
                documentUri: res.document.uri,
                documentVersion: res.document.version,
                diagnostics: [],
                leanConnected: true,
                hasReceivedLspDiagnostics: false,
                documentDirty: true,
              })
            : verdict,
        );
        if (verdict.status === 'checking') {
          armVerificationWatchdog();
        }
        const proof = await bridge.getProofState(
          session.id,
          targetPath,
          cursorPos.line,
          cursorPos.character,
        );
        if (seq !== fileOpSeqRef.current) {
          return;
        }
        setProofSnapshot(proof.snapshot);
        setInspectedSubexpr(null);
        setSubexprUnavailable(false);
        try {
          const symbols = await bridge.getDocumentSymbols(session.id, targetPath);
          if (seq === fileOpSeqRef.current) {
            setDeclarations(symbols);
          }
        } catch {
          // Keep previous outline if file temporarily has syntax errors
        }
        await refreshLogs();
      } catch (err) {
        if (seq === fileOpSeqRef.current) {
          const message = err instanceof Error ? err.message : 'Failed to sync document';
          setConnectionError(message);
          if (err instanceof BridgeHttpError && err.code === 'SESSION_NOT_FOUND') {
            handleSessionLost();
          } else if (leanSyncRef.current?.content !== content) {
            setExplorerSyncError({ content, message });
          }
        }
      }
    },
    [
      activeDocument,
      armVerificationWatchdog,
      bridge,
      cursorPos,
      handleSessionLost,
      latestVerdict,
      refreshLogs,
      session,
      trackDocumentOp,
    ],
  );

  const handleSyncDocument = useCallback(async () => {
    await syncDocumentContent(editorContent);
  }, [editorContent, syncDocumentContent]);

  // ── Validation explorer ─────────────────────────────────────────────────
  // Lean's copy of the open document, if it belongs to the current session.
  const currentSync =
    leanSync &&
    session?.id === leanSync.sessionId &&
    activeDocument?.relativePath === leanSync.relativePath
      ? leanSync
      : null;
  const isInSync = currentSync !== null && currentSync.content === editorContent;

  const leanWidgets = useLeanWidgets(
    activePage === 'workbench' && isInSync && !isFileProcessing ? currentSync : null,
    cursorPos,
    async (subject, position, signal) =>
      (
        await bridge.getLeanWidgets(
          subject.sessionId,
          subject.relativePath,
          subject.version,
          position,
          signal,
        )
      ).widgets,
  );

  /** Opens the edited text in a session that does not hold the document yet. */
  const openEditorContentInLean = useCallback(
    async (activeSession: LeanSession, relativePath: string, content: string) => {
      const seq = ++fileOpSeqRef.current;
      setExplorerSyncError(null);
      try {
        const res = await trackDocumentOp(
          bridge.openDocument(activeSession.id, relativePath, content),
        );
        if (seq !== fileOpSeqRef.current) {
          return;
        }
        hasUnsyncedEditsRef.current = editorContentRef.current !== content;
        setActiveDocument(res.document);
        setLeanSync(toSyncPoint(activeSession.id, res.document));
        setDiagnostics(res.diagnostics);
        if (!hasUnsyncedEditsRef.current) {
          setVerification(latestVerdict(activeSession.id, res.verification));
        }
      } catch (err) {
        if (seq !== fileOpSeqRef.current) {
          return;
        }
        if (err instanceof BridgeHttpError && err.code === 'SESSION_NOT_FOUND') {
          handleSessionLost();
        } else {
          setExplorerSyncError({
            content,
            message: err instanceof Error ? err.message : 'Failed to open document',
          });
        }
      }
    },
    [bridge, handleSessionLost, latestVerdict, trackDocumentOp],
  );

  const explorerDocumentPath = activeDocument?.relativePath.endsWith('.lean')
    ? activeDocument.relativePath
    : null;
  const explorerSyncFailed = explorerSyncError?.content === editorContent;

  // One synchronization at a time: when it ends, `isSyncing` re-runs this effect
  // and the text typed meanwhile is sent in turn. Intermediate texts never are.
  useEffect(() => {
    if (
      activePage !== 'explorer' ||
      !session ||
      !explorerDocumentPath ||
      isInSync ||
      isSyncing ||
      explorerSyncFailed
    ) {
      return;
    }
    const timer = setTimeout(
      () => {
        if (pendingDocumentOpsRef.current > 0) {
          return;
        }
        if (currentSync) {
          void syncDocumentContent(editorContent);
        } else {
          void openEditorContentInLean(session, explorerDocumentPath, editorContent);
        }
      },
      currentSync ? EXPLORER_SYNC_DELAY_MS : 50,
    );
    return () => clearTimeout(timer);
  }, [
    activePage,
    currentSync,
    editorContent,
    explorerDocumentPath,
    explorerSyncFailed,
    isInSync,
    isSyncing,
    openEditorContentInLean,
    session,
    syncDocumentContent,
  ]);

  // The kind of a declaration (theorem, def…) is only known once Lean has
  // processed it: ask again while the outline is empty or incomplete.
  useEffect(() => {
    if (activePage !== 'explorer' || !currentSync || !isInSync) {
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;
    const load = async () => {
      attempts += 1;
      let complete = false;
      try {
        const { declarations: symbols, headerFailed } = await bridge.getDocumentOutline(
          currentSync.sessionId,
          currentSync.relativePath,
        );
        if (cancelled) {
          return;
        }
        setHeaderFailedSync(headerFailed ? currentSync : null);
        complete =
          headerFailed || (symbols.length > 0 && symbols.every((symbol) => symbol.keyword));
        if (symbols.length > 0 || !isFileProcessing) {
          setDeclarations(symbols);
        }
      } catch {
        // Keep the previous outline; the next attempt may succeed.
      }
      if (!cancelled && !complete && attempts < 8) {
        timer = setTimeout(() => void load(), 1000);
      }
    };
    void load();
    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [activePage, bridge, currentSync, isFileProcessing, isInSync]);

  // Until the reader chooses, follow the declaration selected in the workbench
  // or the first theorem. A chosen target is kept even when an edit removes it.
  const explorerDefaultTarget = useMemo(() => {
    const options = explorerDocumentPath ? listTargets(declarations, explorerDocumentPath) : [];
    const pick =
      options.find(
        (option) =>
          option.declaration.id === selectedDeclarationId &&
          isProvableDeclaration(option.declaration),
      ) ?? options.find((option) => isProvableDeclaration(option.declaration));
    return pick
      ? { relativePath: pick.relativePath, name: pick.name, occurrence: pick.occurrence }
      : null;
  }, [declarations, explorerDocumentPath, selectedDeclarationId]);
  useEffect(() => {
    if (
      activePage === 'explorer' &&
      explorerDefaultTarget &&
      explorerTarget?.relativePath !== explorerDocumentPath
    ) {
      setExplorerTarget(explorerDefaultTarget);
    }
  }, [activePage, explorerDefaultTarget, explorerDocumentPath, explorerTarget]);
  const activeExplorerTarget =
    explorerTarget?.relativePath === explorerDocumentPath ? explorerTarget : null;

  const isElementShown = activePage === 'explorer' && explorerViewLevel === 'element';
  const validationFlow = useValidationFlow({
    bridge,
    syncPoint: isElementShown && isInSync ? currentSync : null,
    target: activeExplorerTarget,
    leanActivity: diagnostics,
    onDocumentLost: useCallback(() => setLeanSync(null), []),
    onSessionLost: handleSessionLost,
  });

  const flowDependencies = useFlowDependencies({
    bridge,
    syncPoint: isElementShown && isInSync ? currentSync : null,
    target: activeExplorerTarget,
    flow: validationFlow.flow,
  });

  // The last text Lean received in this session: kept while the editor is ahead of it.
  const lastProjectSyncRef = useRef<{ relativePath: string; version: number } | null>(null);
  if (leanSync && session?.id === leanSync.sessionId) {
    lastProjectSyncRef.current = { relativePath: leanSync.relativePath, version: leanSync.version };
  } else if (!session) {
    lastProjectSyncRef.current = null;
  }
  const projectGraph = useProjectGraph({
    subject: session?.id ?? null,
    revision: projectMapRevision(
      session?.id ?? null,
      lastProjectSyncRef.current,
      project?.files ?? [],
    ),
    auto: true,
    isDisplayed:
      activePage === 'explorer' &&
      (explorerLevel === 'project' || explorerPresentation === 'cockpit'),
    request: (signal) => bridge.getProjectGraph(session!.id, signal),
    onSessionLost: handleSessionLost,
  });
  const fileGraph = useProjectGraph({
    subject:
      session && explorerDocumentPath ? JSON.stringify([session.id, explorerDocumentPath]) : null,
    revision: isInSync && !isFileProcessing ? currentSync : null,
    auto: false,
    isDisplayed:
      activePage === 'explorer' && (explorerLevel === 'file' || explorerPresentation === 'cockpit'),
    request: (signal) =>
      bridge.getFileGraph(
        currentSync!.sessionId,
        currentSync!.relativePath,
        currentSync!.version,
        signal,
      ),
    onSessionLost: handleSessionLost,
  });

  const explorerSyncState = ((): ExplorerSyncState => {
    if (!bridgeAvailable) return 'no-bridge';
    if (!session) return 'no-session';
    if (explorerViewLevel === 'project') return 'ready';
    if (explorerSyncFailed) return 'error';
    if (explorerDocumentPath && (isSyncing || !currentSync)) return 'syncing';
    if (explorerDocumentPath && !isInSync) return 'unsynced';
    if (explorerViewLevel === 'file') {
      return !explorerDocumentPath ? 'no-target' : isFileProcessing ? 'elaborating' : 'ready';
    }
    if (headerFailedSync !== null && headerFailedSync === currentSync) return 'header-failed';
    if (!activeExplorerTarget) return isFileProcessing ? 'elaborating' : 'no-target';
    return validationFlow.phase === 'idle' ? 'loading' : validationFlow.phase;
  })();

  const analysisJournal = useAnalysisJournal({
    key:
      project && activeExplorerTarget
        ? JSON.stringify([
            project.rootPath,
            activeExplorerTarget.relativePath,
            activeExplorerTarget.name,
            activeExplorerTarget.occurrence,
          ])
        : null,
    syncState: explorerSyncState,
    dependencyPhase: flowDependencies.phase,
    flow: flowDependencies.flow,
    documentVersion: currentSync?.version ?? null,
  });

  const fileObservations = useFileObservations({
    projectRoot: project?.rootPath ?? null,
    sessionId: session?.id ?? null,
    fileGraph:
      fileGraph.phase === 'done' || fileGraph.graph?.freshness === 'stale' ? fileGraph.graph : null,
    files: project?.files ?? [],
  });
  const projectCockpitData = useMemo(
    () =>
      project
        ? projectCockpit({
            projectGraph: projectGraph.graph,
            observations: fileObservations.observations,
            journals: analysisJournal.all,
            projectRoot: project.rootPath,
          })
        : null,
    [analysisJournal.all, fileObservations.observations, project, projectGraph.graph],
  );

  const handleEditorChange = useCallback(
    (content: string) => {
      hasUnsyncedEditsRef.current = true;
      subexprSeqRef.current += 1;
      setEditorContent(content);
      setInspectedSubexpr(null);
      setSubexprUnavailable(false);
      setActiveDocument((prev) => (prev ? { ...prev, isDirty: true } : prev));
      if (activeDocument) {
        setVerification(
          deriveVerificationResultFromDiagnostics({
            documentUri: activeDocument.uri,
            documentVersion: activeDocument.version,
            diagnostics: [],
            leanConnected: Boolean(session),
            hasReceivedLspDiagnostics: false,
            documentDirty: true,
          }),
        );
      }
    },
    [activeDocument, session],
  );

  const refreshMathlibStatus = useCallback(async () => {
    try {
      setMathlibStatus(await bridge.getMathlibStatus());
    } catch {
      setMathlibStatus(null);
    }
  }, [bridge]);

  useEffect(() => {
    if (activePage !== 'library') {
      return;
    }
    void refreshMathlibStatus();
    const timer = window.setInterval(() => void refreshMathlibStatus(), 3000);
    return () => window.clearInterval(timer);
  }, [activePage, refreshMathlibStatus]);

  const handleInstallMathlib = useCallback(async () => {
    try {
      const res = await bridge.startMathlibSetup();
      setMathlibStatus(res);
    } catch (err) {
      setConnectionError(err instanceof Error ? err.message : 'Unable to start Mathlib setup');
    }
  }, [bridge]);

  const handleCancelMathlib = useCallback(async () => {
    try {
      const res = await bridge.cancelMathlibSetup();
      setMathlibStatus(res);
    } catch (err) {
      setConnectionError(err instanceof Error ? err.message : 'Unable to cancel Mathlib setup');
    }
  }, [bridge]);

  const insertMathlibSnippet = (content: string, entry: MathlibImport) => {
    const lines = content.split('\n');
    if (!lines.some((l) => l.trim() === 'import Mathlib')) {
      lines.unshift('import Mathlib');
    }
    const example = entry.example ? `${entry.example}\n` : '';
    return `${lines.join('\n')}\n-- Mathlib : ${entry.id}\n#check @${entry.id}\n${example}`;
  };

  const handleImportMathlib = useCallback(
    async (entry: MathlibImport) => {
      if (mathlibStatus?.state !== 'ready' || !mathlibStatus.projectPath) {
        return;
      }
      setImportingId(entry.id);
      try {
        if (project?.rootPath !== mathlibStatus.projectPath) {
          // Opening mathlib-demo replaces the editor's text.
          if (!(await confirmLeaveRef.current())) {
            return;
          }
          setActivePage('workbench');
          setPendingMathlibImport(entry);
          await handleInspectExternalProject(mathlibStatus.projectPath);
        } else if (activeDocument) {
          setActivePage('workbench');
          const next = insertMathlibSnippet(editorContent, entry);
          setEditorContent(next);
          setActiveDocument((prev) => (prev ? { ...prev, isDirty: true } : prev));
          setImportNotice({ name: entry.id, file: activeDocument.relativePath });
          await syncDocumentContent(next);
        } else {
          setActivePage('workbench');
        }
      } finally {
        setImportingId(null);
      }
    },
    [
      activeDocument,
      editorContent,
      handleInspectExternalProject,
      mathlibStatus,
      project,
      syncDocumentContent,
    ],
  );

  const searchMathlib = useCallback((query: string) => bridge.searchMathlib(query), [bridge]);
  const loadMathlibAlphabet = useCallback(() => bridge.getMathlibAlphabet(), [bridge]);
  const loadMathlibLetter = useCallback(
    (letter: string) => bridge.getMathlibLetter(letter),
    [bridge],
  );
  const loadMathlibTopic = useCallback(
    (letter: string, topic: string | null, offset: number) =>
      bridge.getMathlibTopic(letter, topic, offset),
    [bridge],
  );
  const loadMathlibSource = useCallback(
    (file: string, line: number) => bridge.getMathlibSource(file, line),
    [bridge],
  );

  const findMathlibPattern = useCallback(
    (pattern: string) => {
      if (!session) {
        return Promise.reject(new Error('No Lean session'));
      }
      return bridge.findMathlibPattern(session.id, pattern);
    },
    [bridge, session],
  );
  const patternSessionReady =
    connectionState === 'connected' &&
    session !== null &&
    mathlibStatus?.state === 'ready' &&
    project?.rootPath === mathlibStatus.projectPath;

  const handleOpenMathlibCatalog = useCallback(async () => {
    const file = mathlibStatus?.catalogFile;
    if (mathlibStatus?.state !== 'ready' || !mathlibStatus.projectPath || !file) {
      return;
    }
    if (activeDocument?.relativePath !== file || project?.rootPath !== mathlibStatus.projectPath) {
      if (!(await confirmLeaveRef.current())) {
        return;
      }
    }
    setActivePage('workbench');
    if (project?.rootPath !== mathlibStatus.projectPath) {
      setPendingMathlibFile(file);
      await handleInspectExternalProject(mathlibStatus.projectPath);
    } else if (activeDocument?.relativePath !== file) {
      await selectFile(project, file, session);
    }
  }, [activeDocument, handleInspectExternalProject, mathlibStatus, project, selectFile, session]);

  // Opens the catalog file once the mathlib-demo project has been inspected.
  useEffect(() => {
    if (!pendingMathlibFile || !activeDocument || !project || !mathlibStatus) {
      return;
    }
    if (project.rootPath !== mathlibStatus.projectPath) {
      return;
    }
    const file = pendingMathlibFile;
    setPendingMathlibFile(null);
    void selectFile(project, file, session);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingMathlibFile, activeDocument, project, mathlibStatus]);

  // Once the mathlib-demo project has been inspected (including the trust
  // flow) and a document is open, insert the pending theorem and verify it.
  useEffect(() => {
    if (!pendingMathlibImport || !activeDocument || !project || !mathlibStatus) {
      return;
    }
    if (project.rootPath !== mathlibStatus.projectPath) {
      return;
    }
    const entry = pendingMathlibImport;
    setPendingMathlibImport(null);
    setImportingId(entry.id);
    const next = insertMathlibSnippet(editorContent, entry);
    setEditorContent(next);
    setActiveDocument((prev) => (prev ? { ...prev, isDirty: true } : prev));
    setImportNotice({ name: entry.id, file: activeDocument.relativePath });
    void syncDocumentContent(next).finally(() => setImportingId(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingMathlibImport, activeDocument, project, mathlibStatus]);

  const handleResetDocument = useCallback(async () => {
    if (!project || !activeDocument) {
      return;
    }
    await selectFile(project, activeDocument.relativePath, session);
  }, [activeDocument, project, selectFile, session]);

  const handleQueryProofState = useCallback(async () => {
    if (!session || !activeDocument) {
      return;
    }
    const seq = ++proofQuerySeqRef.current;
    const docPath = activeDocument.relativePath;
    try {
      setInspectedSubexpr(null);
      setSubexprUnavailable(false);
      const proof = await bridge.getProofState(
        session.id,
        docPath,
        cursorPos.line,
        cursorPos.character,
      );
      if (seq !== proofQuerySeqRef.current) {
        return;
      }
      setProofSnapshot(proof.snapshot);
      if (!hasUnsyncedEditsRef.current) {
        setVerification(latestVerdict(session.id, proof.verification));
      }
      await refreshLogs();
    } catch (err) {
      if (seq === proofQuerySeqRef.current) {
        setConnectionError(err instanceof Error ? err.message : 'Failed to query proof state');
      }
    }
  }, [activeDocument, bridge, cursorPos, latestVerdict, refreshLogs, session]);

  const handleQueryTimeline = useCallback(async () => {
    if (!session || !activeDocument) {
      return;
    }
    const seq = ++timelineSeqRef.current;
    const docPath = activeDocument.relativePath;
    try {
      const selectedDecl = declarations.find((d) => d.id === selectedDeclarationId);
      const positions = collectTimelinePositions(editorContent, cursorPos, selectedDecl?.range);
      const res = await bridge.getProofTimeline(
        session.id,
        docPath,
        positions,
        selectedDecl?.name ?? null,
      );
      if (seq !== timelineSeqRef.current) {
        return;
      }
      setProofTimeline(res.timeline);
      if (!hasUnsyncedEditsRef.current) {
        setVerification(latestVerdict(session.id, res.verification));
      }
      await refreshLogs();
    } catch (err) {
      if (seq === timelineSeqRef.current) {
        setConnectionError(err instanceof Error ? err.message : 'Failed to query proof timeline');
      }
    }
  }, [
    activeDocument,
    bridge,
    cursorPos,
    declarations,
    editorContent,
    latestVerdict,
    refreshLogs,
    selectedDeclarationId,
    session,
  ]);

  const handleSelectDeclaration = useCallback(
    async (decl: DocumentDeclaration) => {
      const proofSeq = ++proofQuerySeqRef.current;
      const timelineSeq = ++timelineSeqRef.current;
      subexprSeqRef.current += 1;
      setSelectedDeclarationId(decl.id);
      setInspectedSubexpr(null);
      setSubexprUnavailable(false);
      const positions = collectTimelinePositions(
        editorContent,
        decl.selectionRange.start,
        decl.range,
      );
      const firstLine = positions[0]?.line;
      const targetPos =
        firstLine !== undefined
          ? { line: firstLine, character: firstNonWhitespaceCol(editorContent, firstLine) }
          : decl.selectionRange.start;
      setCursorPos(targetPos);

      if (!session || !activeDocument) {
        return;
      }
      const docPath = activeDocument.relativePath;
      try {
        const [proof, timelineRes] = await Promise.all([
          bridge.getProofState(session.id, docPath, targetPos.line, targetPos.character),
          bridge.getProofTimeline(session.id, docPath, positions, decl.name),
        ]);
        if (proofSeq !== proofQuerySeqRef.current || timelineSeq !== timelineSeqRef.current) {
          return;
        }
        setProofTimeline(timelineRes.timeline);
        if (!hasUnsyncedEditsRef.current) {
          setVerification(latestVerdict(session.id, timelineRes.verification));
        }
        // No Lean goal exists at the declaration line, nor at the start of the
        // ':= by' line: plainGoal only reports goals on tactic lines, before
        // the tactic runs. Walk the timeline steps and query each step's start
        // position until one reports the goal with its hypotheses.
        let snapshot = proof.snapshot;
        let snapshotPos = targetPos;
        const hasGoals = snapshot.availability === 'available' && snapshot.goals.length > 0;
        if (!hasGoals) {
          for (const step of timelineRes.timeline.steps) {
            if (proofSeq !== proofQuerySeqRef.current) {
              return;
            }
            try {
              const before = await bridge.getProofState(
                session.id,
                docPath,
                step.step.range.start.line,
                step.step.range.start.character,
              );
              if (proofSeq !== proofQuerySeqRef.current) {
                return;
              }
              if (
                before.snapshot.availability === 'available' &&
                before.snapshot.goals.length > 0
              ) {
                snapshot = before.snapshot;
                snapshotPos = step.step.range.start;
                break;
              }
            } catch {
              // Keep the current snapshot if this query fails.
            }
          }
        }
        if (proofSeq !== proofQuerySeqRef.current) {
          return;
        }
        setProofSnapshot(snapshot);
        setCursorPos(snapshotPos);
        await refreshLogs();
      } catch (err) {
        if (proofSeq === proofQuerySeqRef.current) {
          setConnectionError(
            err instanceof Error ? err.message : 'Failed to inspect selected theorem',
          );
        }
      }
    },
    [activeDocument, bridge, editorContent, latestVerdict, refreshLogs, session],
  );

  const handleInspectSubexpr = useCallback(
    async (node: TaggedTextNode, exprText: string) => {
      if (!session || !activeDocument) {
        return;
      }
      const seq = ++subexprSeqRef.current;
      setIsInspectingSubexpr(true);
      setSubexprUnavailable(false);
      setInspectedSubexpr(null);
      try {
        const info = await bridge.getSubexprInfo(
          session.id,
          activeDocument.relativePath,
          cursorPos.line,
          cursorPos.character,
          node.rpcInfo,
          exprText,
        );
        if (seq !== subexprSeqRef.current) {
          return;
        }
        if (info) {
          setInspectedSubexpr(info);
        } else {
          setSubexprUnavailable(true);
        }
      } catch {
        if (seq === subexprSeqRef.current) {
          setSubexprUnavailable(true);
        }
      } finally {
        if (seq === subexprSeqRef.current) {
          setIsInspectingSubexpr(false);
        }
      }
    },
    [activeDocument, bridge, cursorPos, session],
  );

  const refreshAiStatus = useCallback(async () => {
    try {
      setAiStatus(await bridge.getAiStatus());
    } catch {
      // Bridge without AI support or temporarily unavailable
    }
  }, [bridge]);

  useEffect(() => {
    if (bridgeAvailable || settingsOpen) {
      void refreshAiStatus();
    }
  }, [bridgeAvailable, settingsOpen, refreshAiStatus]);

  const handleSaveAiConfig = useCallback(
    async (apiKey: string | null, model: string | null) => {
      await bridge.configureAi(apiKey, model);
      await refreshAiStatus();
    },
    [bridge, refreshAiStatus],
  );

  const handleExplainWithAi = useCallback(async () => {
    if ((!proofSnapshot && !activeDocument) || aiBusy) {
      return;
    }
    setAiBusy(true);
    setAiError(null);
    setAiExplanation(null);
    try {
      const request = extractAiProofContext({
        language: locale,
        editorContent,
        cursorLine: cursorPos.line,
        proofSnapshot,
        declarations,
        selectedDeclarationId,
        diagnostics,
        verification,
      });
      const explanation = await bridge.explainWithAi(request);
      setAiExplanation(explanation);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI request failed');
    } finally {
      setAiBusy(false);
    }
  }, [
    activeDocument,
    aiBusy,
    bridge,
    cursorPos.line,
    declarations,
    diagnostics,
    editorContent,
    locale,
    proofSnapshot,
    selectedDeclarationId,
    verification,
  ]);

  const explorerAi = useMemo(
    () => ({
      configured: aiStatus?.configured ?? false,
      model: aiStatus?.model ?? null,
      language: locale,
      explain: (request: FlowAiRequest) => bridge.explainWithAi(request),
    }),
    [aiStatus, bridge, locale],
  );

  return (
    <div
      className={`min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 ${
        // Hidden tooltips near the edge would widen the page on small screens.
        activePage === 'explorer' ? 'overflow-x-clip' : ''
      }`}
    >
      <TopHeader
        activePage={activePage}
        onNavigate={(page) => {
          setGlossaryFocus(null);
          setActivePage(page);
        }}
        connectionState={connectionState}
        onPrimaryEngineAction={
          connectionState === 'connected' ? handleDisconnectLean : handleConnectLean
        }
        t={t}
      />
      {appUpdates.status.status === 'available' ? (
        <AppUpdateBanner
          version={appUpdates.status.version}
          t={t}
          onDownload={() => void handleOpenReleasePage()}
          releasePageError={releasePageError}
        />
      ) : null}

      <WorkspaceToolbar
        connectionState={connectionState}
        environment={environment}
        sessionLeanVersion={session?.leanVersion ?? null}
        project={project}
        locale={locale}
        onChangeLocale={setLocale}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenTour={() => {
          setScreenTourOpen(false);
          setTourOpen(true);
        }}
        onOpenScreenHelp={() => {
          markScreenSeen(activePage);
          setScreenTourOpen(true);
        }}
        t={t}
      />

      <ScreenTour
        open={screenTourOpen && !tourOpen}
        screen={activePage}
        onClose={() => setScreenTourOpen(false)}
        t={t}
      />
      {screenTourPrompts &&
      !seenScreens.includes(activePage) &&
      !tourOpen &&
      !screenTourOpen &&
      !settingsOpen ? (
        <ScreenTourPrompt
          key={activePage}
          screen={activePage}
          onStart={() => {
            markScreenSeen(activePage);
            setScreenTourOpen(true);
          }}
          onDismiss={() => markScreenSeen(activePage)}
          t={t}
        />
      ) : null}

      <OnboardingTour
        open={tourOpen}
        onClose={closeTour}
        context={{
          connectionState,
          hasProject: project !== null,
          hasDocument: activeDocument !== null,
          hasSession: session !== null,
          hasDeclarations: declarations.length > 0,
          hasInteractiveProof:
            proofSnapshot?.goals.some(
              (g) => Boolean(g.targetTypeNodes) || g.hypotheses.some((h) => Boolean(h.typeNodes)),
            ) ?? false,
          aiConfigured: aiStatus?.configured ?? false,
        }}
        t={t}
      />

      <div className="flex-1">
        {activePage === 'welcome' ? (
          <WelcomeScreen
            environment={environment}
            checkingEnvironment={checkingEnv || !envChecked}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenWorkbench={() => setActivePage('workbench')}
            onOpenDocs={() => setActivePage('docs')}
            onOpenDemoAndWorkbench={() =>
              guarded(() => {
                void handleOpenDemoProject();
                setActivePage('workbench');
              })
            }
            createProject={
              <CreateProjectCard
                t={t}
                locale={locale}
                lakeInstalled={
                  environment
                    ? environment.lake.installed
                    : checkingEnv || !envChecked
                      ? null
                      : false
                }
                getStatus={() => bridge.getProjectCreationStatus()}
                create={(name, mathlib) => bridge.createProject(name, mathlib)}
                cancel={() => bridge.cancelProjectCreation()}
                onOpenProject={(projectPath) =>
                  guarded(() => {
                    void refreshAvailableProjects();
                    void handleInspectExternalProject(projectPath);
                    setActivePage('workbench');
                  })
                }
              />
            }
            t={t}
          />
        ) : null}

        {activePage === 'workbench' ? (
          <WorkbenchView
            connectionState={connectionState}
            connectionError={connectionError}
            project={project}
            availableProjects={availableProjects}
            onOpenProjectPath={(p) => guarded(() => handleInspectExternalProject(p))}
            onRenameProject={(newName) => guarded(() => handleRenameProject(newName))}
            onDeleteProject={() => void handleDeleteProject()}
            onSaveDocument={() => void handleSaveDocument()}
            hasUnsavedChanges={hasUnsavedChanges}
            diskChanged={isDiskChanged}
            onReloadFromDisk={() => {
              setDiskChange(null);
              void handleResetDocument();
            }}
            onKeepEditorVersion={keepEditorVersion}
            importNotice={importNotice}
            onDismissImportNotice={() => setImportNotice(null)}
            activeDocument={activeDocument}
            editorContent={editorContent}
            cursorPos={cursorPos}
            diagnostics={diagnostics}
            declarations={declarations}
            selectedDeclarationId={selectedDeclarationId}
            proofSnapshot={proofSnapshot}
            leanWidgets={leanWidgets}
            proofTimeline={proofTimeline}
            inspectedSubexpr={inspectedSubexpr}
            isInspectingSubexpr={isInspectingSubexpr}
            subexprUnavailable={subexprUnavailable}
            isFileProcessing={isFileProcessing}
            fileProgressInfo={fileProgressInfo}
            verification={verification}
            logs={logs}
            locale={locale}
            t={t}
            onOpenDemoProject={() => guarded(() => handleOpenDemoProject())}
            onInspectExternalProject={(p) => guarded(() => handleInspectExternalProject(p))}
            onRequestTrustApproval={() => {
              if (project) {
                setPendingTrustProject(project);
                setTrustModalOpen(true);
              }
            }}
            onCloseProject={() => guarded(() => handleCloseProject())}
            onSelectFile={(rel) => {
              if (project && rel !== activeDocument?.relativePath) {
                guarded(() => selectFile(project, rel, session));
              }
            }}
            onCreateFile={handleCreateFile}
            onSelectDeclaration={(decl) => void handleSelectDeclaration(decl)}
            onChangeEditorContent={handleEditorChange}
            onCursorChange={(pos) => {
              setCursorPos((prev) => {
                if (prev.line !== pos.line || prev.character !== pos.character) {
                  subexprSeqRef.current += 1;
                  setInspectedSubexpr(null);
                  setSubexprUnavailable(false);
                }
                return pos;
              });
            }}
            onSyncDocument={() => void handleSyncDocument()}
            onResetDocument={() => guarded(() => handleResetDocument())}
            onConnectLean={() => void handleConnectLean()}
            onDisconnectLean={() => void handleDisconnectLean()}
            onRefreshEnvironment={() => void refreshEnvironment()}
            onQueryProofState={() => void handleQueryProofState()}
            onQueryTimeline={() => void handleQueryTimeline()}
            onInspectSubexpr={(node, exprText) => void handleInspectSubexpr(node, exprText)}
            onClearSubexpr={() => {
              setInspectedSubexpr(null);
              setSubexprUnavailable(false);
            }}
            aiExplanation={aiExplanation}
            aiBusy={aiBusy}
            aiError={aiError}
            aiConfigured={aiStatus?.configured ?? false}
            aiModel={aiStatus?.model ?? null}
            subexprStale={Boolean(inspectedSubexpr && activeDocument?.isDirty)}
            onExplainWithAi={() => void handleExplainWithAi()}
          />
        ) : null}

        {activePage === 'explorer' ? (
          <ExplorerView
            project={project}
            activeDocument={activeDocument}
            editorContent={editorContent}
            diagnostics={diagnostics}
            declarations={declarations}
            target={activeExplorerTarget}
            flow={flowDependencies.flow}
            dependencyPhase={flowDependencies.phase}
            dependencyErrorCode={flowDependencies.errorCode}
            onAnalyseDependencies={flowDependencies.analyse}
            onCancelDependencies={flowDependencies.cancel}
            level={explorerLevel}
            onChangeLevel={setExplorerLevel}
            presentation={explorerPresentation}
            onChangePresentation={setExplorerPresentation}
            journal={analysisJournal.events}
            journalSession={analysisJournal.session}
            onClearJournal={analysisJournal.clear}
            projectCockpit={projectCockpitData}
            onForgetObservations={fileObservations.forget}
            locale={locale}
            projectGraph={projectGraph}
            fileGraph={fileGraph}
            syncState={explorerSyncState}
            syncError={explorerSyncFailed ? explorerSyncError.message : validationFlow.errorMessage}
            connectionError={connectionError}
            bridgeLost={bridgeLost}
            hasSession={session !== null}
            canConnect={connectionState === 'ready' || connectionState === 'error'}
            mapViews={explorerMapViews}
            onOpenDemoProject={() => guarded(() => handleOpenDemoProject('Phase0Demo/Basic.lean'))}
            onConnectLean={() => void handleConnectLean()}
            onSelectFile={(relativePath) => {
              if (project && relativePath !== activeDocument?.relativePath) {
                guarded(() => selectFile(project, relativePath, session));
              }
            }}
            onSelectTarget={setExplorerTarget}
            onRefresh={() => {
              setExplorerSyncError(null);
              validationFlow.refresh();
            }}
            onChangeContent={handleEditorChange}
            onOpenWorkbench={(range) => {
              setCursorPos(range.start);
              setActivePage('workbench');
            }}
            ai={explorerAi}
            t={t}
          />
        ) : null}

        {activePage === 'docs' ? <DocsView t={t} focus={glossaryFocus} /> : null}
        {activePage === 'learn' ? (
          <LearnView
            t={t}
            locale={locale}
            sessionLeanVersion={session?.leanVersion ?? null}
            onOpenGlossary={(id) => {
              setGlossaryFocus({ id, at: Date.now() });
              setActivePage('docs');
            }}
          />
        ) : null}
        {activePage === 'guides' ? <GuidesView t={t} /> : null}

        {activePage === 'library' ? (
          <MathlibLibraryView
            status={mathlibStatus}
            importingId={importingId}
            onInstall={() => void handleInstallMathlib()}
            onCancel={() => void handleCancelMathlib()}
            onImport={(entry) => void handleImportMathlib(entry)}
            onOpenCatalog={() => void handleOpenMathlibCatalog()}
            onSearch={searchMathlib}
            onLoadSource={loadMathlibSource}
            onImportName={(name) => void handleImportMathlib({ id: name })}
            onFindPattern={findMathlibPattern}
            patternSessionReady={patternSessionReady}
            onLoadAlphabet={loadMathlibAlphabet}
            onLoadLetter={loadMathlibLetter}
            onLoadTopic={loadMathlibTopic}
            t={t}
            locale={locale}
          />
        ) : null}
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        locale={locale}
        onChangeLocale={setLocale}
        theme={theme}
        onChangeTheme={setTheme}
        guidedWorkflowVisible={guidedWorkflowVisible}
        onChangeGuidedWorkflowVisible={setGuidedWorkflowVisible}
        screenTourPrompts={screenTourPrompts}
        onChangeScreenTourPrompts={setScreenTourPrompts}
        onResetScreenTours={resetScreenTours}
        bridgeEndpoint={bridge.endpoint}
        environment={environment}
        project={project}
        checkingEnvironment={checkingEnv}
        onRefreshEnvironment={() => void refreshEnvironment()}
        aiStatus={aiStatus}
        onSaveAiConfig={handleSaveAiConfig}
        t={t}
        appVersion={appUpdates.appVersion}
        updateStatus={appUpdates.status}
        onCheckForUpdates={() => void appUpdates.checkForUpdates()}
        onOpenReleasePage={() => void handleOpenReleasePage()}
        releasePageError={releasePageError}
      />

      <UnsavedChangesModal
        open={leavePrompt !== null}
        fileName={activeDocument?.relativePath ?? ''}
        canSave={Boolean(project && !project.isIsolatedDemo)}
        closing={leavePrompt?.closing ?? false}
        onSave={() => {
          const prompt = leavePrompt;
          setLeavePrompt(null);
          void handleSaveDocument().then((saved) => prompt?.resolve(saved));
        }}
        onDiscard={() => {
          leavePrompt?.resolve(true);
          setLeavePrompt(null);
        }}
        onCancel={() => {
          leavePrompt?.resolve(false);
          setLeavePrompt(null);
        }}
        t={t}
      />
      <WorkspaceTrustModal
        project={pendingTrustProject}
        open={trustModalOpen}
        onApprove={() => void handleApproveTrust()}
        onCancel={() => {
          setTrustModalOpen(false);
          setPendingTrustProject(null);
        }}
        t={t}
      />

      {guidedWorkflowVisible ? (
        <GuidedWorkflow
          context={
            {
              connected: session !== null,
              hasProject: project !== null,
              hasDocument: activeDocument !== null,
              synced: verification !== null && activeDocument?.isDirty === false,
              hasProofState: proofSnapshot !== null,
              verificationStatus:
                verification?.status === 'verified_by_lean'
                  ? 'verified_by_lean'
                  : verification?.status === 'failed_in_lean'
                    ? 'failed_in_lean'
                    : 'pending',
            } satisfies GuidedWorkflowContext
          }
          activePage={activePage}
          onNavigate={setActivePage}
          t={t}
        />
      ) : null}
    </div>
  );
}

export default App;

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getDictionary, type SupportedLocale } from '@lvl/i18n';
import {
  createUnavailableProofSnapshot,
  deriveVerificationResultFromDiagnostics,
  type Diagnostic,
  type Document,
  type DocumentPosition,
  type EngineConnectionState,
  type LeanEnvironment,
  type LeanSession,
  type Project,
  type ProofSnapshot,
  type VerificationResult,
} from '@lvl/proof-model';
import { LeanBridgeClient, type BridgeLogRecord } from './bridgeClient';
import { FeasibilityView } from './components/FeasibilityView';
import { SettingsModal } from './components/SettingsModal';
import { TopHeader, type ActivePage } from './components/TopHeader';
import { WelcomeScreen } from './components/WelcomeScreen';
import { WorkbenchView } from './components/WorkbenchView';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';

const STORAGE_LOCALE_KEY = 'lvl.locale';
const STORAGE_THEME_KEY = 'lvl.theme';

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

  const [activePage, setActivePage] = useState<ActivePage>('welcome');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const bridge = useMemo(() => new LeanBridgeClient('/api/bridge'), []);
  const t = useMemo(() => getDictionary(locale), [locale]);

  const [environment, setEnvironment] = useState<LeanEnvironment | null>(null);
  const [checkingEnv, setCheckingEnv] = useState(false);
  const [connectionState, setConnectionState] = useState<EngineConnectionState>('unavailable');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [session, setSession] = useState<LeanSession | null>(null);

  const [project, setProject] = useState<Project | null>(null);
  const [activeDocument, setActiveDocument] = useState<Document | null>(null);
  const [editorContent, setEditorContent] = useState('');
  const [cursorPos, setCursorPos] = useState<DocumentPosition>({ line: 0, character: 0 });
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [proofSnapshot, setProofSnapshot] = useState<ProofSnapshot | null>(null);
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [logs, setLogs] = useState<BridgeLogRecord[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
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

  const refreshEnvironment = useCallback(async () => {
    setCheckingEnv(true);
    setConnectionError(null);
    try {
      const healthy = await bridge.checkHealth();
      if (!healthy) {
        setConnectionState('unavailable');
        setEnvironment(null);
        return;
      }
      const env = await bridge.getEnvironment();
      setEnvironment(env);
      if (!session) {
        setConnectionState(env.lean.installed ? 'unavailable' : 'not_installed');
      }
      await refreshLogs();
    } catch (err) {
      setConnectionState('error');
      setConnectionError(err instanceof Error ? err.message : 'Environment check failed');
    } finally {
      setCheckingEnv(false);
    }
  }, [bridge, refreshLogs, session]);

  useEffect(() => {
    void refreshEnvironment();
  }, [refreshEnvironment]);

  const selectFile = useCallback(
    async (proj: Project, relativePath: string, activeSession: LeanSession | null) => {
      try {
        if (activeSession) {
          const res = await bridge.openDocument(activeSession.id, relativePath);
          setActiveDocument(res.document);
          setEditorContent(res.document.content);
          setDiagnostics(res.diagnostics);
          setVerification(res.verification);
          const proof = await bridge.getProofState(activeSession.id, relativePath, 0, 0);
          setProofSnapshot(proof.snapshot);
          await refreshLogs();
        } else {
          const doc = await bridge.readProjectFile(proj.rootPath, relativePath);
          setActiveDocument(doc);
          setEditorContent(doc.content);
          setDiagnostics([]);
          setProofSnapshot(
            createUnavailableProofSnapshot({
              documentUri: doc.uri,
              documentVersion: doc.version,
              position: { line: 0, character: 0 },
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
        setCursorPos({ line: 0, character: 0 });
      } catch (err) {
        setConnectionError(err instanceof Error ? err.message : 'Failed to open file');
      }
    },
    [bridge, refreshLogs],
  );

  const handleOpenDemoProject = useCallback(async () => {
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
        demo.files.find((f) => f.relativePath === 'Phase0Demo.lean') ??
        demo.files.find((f) => f.extension === '.lean');
      if (preferredFile) {
        await selectFile(demo, preferredFile.relativePath, session);
      }
      await refreshLogs();
    } catch (err) {
      setConnectionError(err instanceof Error ? err.message : 'Unable to open demo project');
    }
  }, [bridge, refreshLogs, selectFile, session]);

  const handleCloseProject = useCallback(async () => {
    if (session) {
      setConnectionState('disconnecting');
      try {
        await bridge.stopSession(session.id);
      } catch {
        // Ignore stop error on close
      }
      setSession(null);
      setConnectionState(environment?.lean.installed ? 'unavailable' : 'not_installed');
    }
    setProject(null);
    setActiveDocument(null);
    setEditorContent('');
    setDiagnostics([]);
    setProofSnapshot(null);
    setVerification(null);
  }, [bridge, environment, session]);

  const handleConnectLean = useCallback(async () => {
    setConnectionError(null);
    if (!environment?.lean.installed) {
      setConnectionState('not_installed');
      setConnectionError(t.connectionStates.not_installed);
      return;
    }

    let targetProject = project;
    if (!targetProject) {
      const projects = await bridge.listProjects();
      targetProject = projects[0] ?? null;
      if (targetProject) {
        setProject(targetProject);
      }
    }
    if (!targetProject) {
      setConnectionState('error');
      setConnectionError('No authorized project selected.');
      return;
    }

    setConnectionState('connecting');
    try {
      const started = await bridge.startSession(targetProject.rootPath);
      setSession(started);
      setConnectionState('connected');
      const rel =
        activeDocument?.relativePath ??
        targetProject.files.find((f) => f.extension === '.lean')?.relativePath;
      if (rel) {
        await selectFile(targetProject, rel, started);
      }
      await refreshLogs();
    } catch (err) {
      setSession(null);
      setConnectionState('error');
      setConnectionError(err instanceof Error ? err.message : 'Failed to connect Lean LSP');
      await refreshLogs();
    }
  }, [
    activeDocument,
    bridge,
    environment,
    project,
    refreshLogs,
    selectFile,
    t.connectionStates.not_installed,
  ]);

  const handleDisconnectLean = useCallback(async () => {
    if (!session) {
      return;
    }
    setConnectionState('disconnecting');
    try {
      await bridge.stopSession(session.id);
    } finally {
      setSession(null);
      setConnectionState(environment?.lean.installed ? 'unavailable' : 'not_installed');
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
  }, [activeDocument, bridge, environment, refreshLogs, session]);

  const handleSyncDocument = useCallback(async () => {
    if (!session || !activeDocument) {
      return;
    }
    const nextVersion = activeDocument.version + 1;
    try {
      const res = await bridge.updateDocument(
        session.id,
        activeDocument.relativePath,
        editorContent,
        nextVersion,
      );
      setActiveDocument(res.document);
      setDiagnostics(res.diagnostics);
      setVerification(res.verification);
      const proof = await bridge.getProofState(
        session.id,
        activeDocument.relativePath,
        cursorPos.line,
        cursorPos.character,
      );
      setProofSnapshot(proof.snapshot);
      await refreshLogs();
    } catch (err) {
      setConnectionError(err instanceof Error ? err.message : 'Failed to sync document');
    }
  }, [activeDocument, bridge, cursorPos, editorContent, refreshLogs, session]);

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
    try {
      const proof = await bridge.getProofState(
        session.id,
        activeDocument.relativePath,
        cursorPos.line,
        cursorPos.character,
      );
      setProofSnapshot(proof.snapshot);
      setVerification(proof.verification);
      await refreshLogs();
    } catch (err) {
      setConnectionError(err instanceof Error ? err.message : 'Failed to query proof state');
    }
  }, [activeDocument, bridge, cursorPos, refreshLogs, session]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopHeader
        activePage={activePage}
        onNavigate={setActivePage}
        connectionState={connectionState}
        onPrimaryEngineAction={
          connectionState === 'connected' ? handleDisconnectLean : handleConnectLean
        }
        t={t}
      />

      <WorkspaceToolbar
        connectionState={connectionState}
        environment={environment}
        project={project}
        locale={locale}
        onChangeLocale={setLocale}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onOpenSettings={() => setSettingsOpen(true)}
        t={t}
      />

      <div className="flex-1">
        {activePage === 'welcome' ? (
          <WelcomeScreen
            environment={environment}
            checkingEnvironment={checkingEnv}
            onRefreshEnvironment={() => void refreshEnvironment()}
            onOpenWorkbench={() => setActivePage('workbench')}
            onOpenDemoAndWorkbench={() => {
              void handleOpenDemoProject();
              setActivePage('workbench');
            }}
            t={t}
          />
        ) : null}

        {activePage === 'workbench' ? (
          <WorkbenchView
            connectionState={connectionState}
            connectionError={connectionError}
            environment={environment}
            project={project}
            activeDocument={activeDocument}
            editorContent={editorContent}
            cursorPos={cursorPos}
            diagnostics={diagnostics}
            proofSnapshot={proofSnapshot}
            verification={verification}
            logs={logs}
            locale={locale}
            t={t}
            onOpenDemoProject={() => void handleOpenDemoProject()}
            onCloseProject={() => void handleCloseProject()}
            onSelectFile={(rel) => {
              if (project) {
                void selectFile(project, rel, session);
              }
            }}
            onChangeEditorContent={(val) => {
              setEditorContent(val);
              setActiveDocument((prev) => (prev ? { ...prev, isDirty: true } : prev));
            }}
            onCursorChange={(pos) => setCursorPos(pos)}
            onSyncDocument={() => void handleSyncDocument()}
            onResetDocument={() => void handleResetDocument()}
            onConnectLean={() => void handleConnectLean()}
            onDisconnectLean={() => void handleDisconnectLean()}
            onRefreshEnvironment={() => void refreshEnvironment()}
            onQueryProofState={() => void handleQueryProofState()}
          />
        ) : null}

        {activePage === 'architecture' ? <FeasibilityView t={t} /> : null}
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        locale={locale}
        onChangeLocale={setLocale}
        theme={theme}
        onChangeTheme={setTheme}
        bridgeEndpoint={bridge.endpoint}
        t={t}
      />
    </div>
  );
}

export default App;

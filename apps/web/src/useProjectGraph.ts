import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { markFlowStale, type ProjectGraph } from '@lvl/proof-model';
import { BridgeHttpError } from './bridgeClient';

export type GraphPhase = 'unavailable' | 'idle' | 'running' | 'done' | 'error';

export interface ProjectGraphState {
  graph: ProjectGraph | null;
  phase: GraphPhase;
  errorCode: string | null;
  load: () => void;
  cancel: () => void;
}

interface UseProjectGraphOptions {
  /** What the map is about; another subject drops the previous map. */
  subject: string | null;
  /**
   * Exact state the answer describes: a session, or one version of a document.
   * Null while Lean is not ready. A map made for another state is shown as stale.
   */
  revision: unknown;
  /** Loads without being asked, each time the map is displayed. */
  auto: boolean;
  isDisplayed: boolean;
  request: (signal: AbortSignal) => Promise<ProjectGraph>;
  onSessionLost: () => void;
}

/**
 * Loads the map of a project or of a file. Leaving the map, or any change of
 * what it describes, cancels the request and discards its answer.
 */
/**
 * Revision of what the project map reads: the files of the project (a save, a new
 * or removed file changes their list or sizes) and the last text synced with Lean,
 * which the map takes for the open file. Null without a session.
 */
export function projectMapRevision(
  sessionId: string | null,
  lastSync: { relativePath: string; version: number } | null,
  files: ReadonlyArray<{ relativePath: string; sizeBytes?: number }>,
): string | null {
  return sessionId === null
    ? null
    : JSON.stringify([
        sessionId,
        lastSync ? [lastSync.relativePath, lastSync.version] : null,
        files.map((file) => [file.relativePath, file.sizeBytes ?? null]),
      ]);
}

export function useProjectGraph({
  subject,
  revision,
  auto,
  isDisplayed,
  request,
  onSessionLost,
}: UseProjectGraphOptions): ProjectGraphState {
  const [result, setResult] = useState<{
    graph: ProjectGraph;
    subject: string;
    revision: unknown;
  } | null>(null);
  const [state, setState] = useState<{ phase: 'idle' | 'running' | 'error'; code?: string }>({
    phase: 'idle',
  });
  const running = useRef<AbortController | null>(null);
  const callbacks = useRef({ request, onSessionLost });
  callbacks.current = { request, onSessionLost };

  const cancel = useCallback(() => {
    running.current?.abort();
    running.current = null;
    setState({ phase: 'idle' });
  }, []);

  const load = useCallback(() => {
    if (subject === null || !revision) {
      return;
    }
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setState({ phase: 'running' });
    callbacks.current
      .request(controller.signal)
      .then((graph) => {
        if (!controller.signal.aborted) {
          setResult({ graph, subject, revision });
          setState({ phase: 'idle' });
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        const code = err instanceof BridgeHttpError ? (err.code ?? undefined) : undefined;
        setState({ phase: 'error', code });
        if (code === 'SESSION_NOT_FOUND') {
          callbacks.current.onSessionLost();
        }
      });
  }, [revision, subject]);

  useEffect(() => {
    if (auto && isDisplayed) {
      load();
    }
    return cancel;
  }, [auto, cancel, isDisplayed, load]);

  // Decided while rendering, so that no frame shows an outdated status.
  const matches = result !== null && result.subject === subject;
  const isCurrent = matches && Boolean(revision) && result.revision === revision;
  const loaded = matches ? result.graph : null;
  const graph = useMemo(
    () => (!loaded || isCurrent ? loaded : markFlowStale(loaded)),
    [isCurrent, loaded],
  );
  return {
    graph,
    phase:
      state.phase === 'running' || (state.phase === 'error' && revision)
        ? state.phase
        : isCurrent
          ? 'done'
          : revision
            ? 'idle'
            : 'unavailable',
    errorCode: state.phase === 'error' ? (state.code ?? 'UNKNOWN') : null,
    load,
    cancel,
  };
}

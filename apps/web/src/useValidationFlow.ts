import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { markFlowStale, type ValidationFlow } from '@lvl/proof-model';
import { BridgeHttpError, type LeanBridgeClient } from './bridgeClient';

/** Document content Lean actually holds. A new object is created at every sync. */
export interface LeanSyncPoint {
  sessionId: string;
  relativePath: string;
  uri: string;
  version: number;
  content: string;
}

/** Declaration followed across edits: by name, then rank among homonyms. */
export interface FlowTarget {
  relativePath: string;
  name: string;
  occurrence: number;
}

export type FlowRequestPhase =
  | 'idle'
  | 'loading'
  | 'elaborating'
  | 'ready'
  | 'file-missing'
  | 'declaration-missing'
  | 'header-failed'
  | 'error';

export interface UseValidationFlowOptions {
  bridge: Pick<LeanBridgeClient, 'getValidationFlow'>;
  /** Null when Lean holds no up-to-date copy of the displayed text. */
  syncPoint: LeanSyncPoint | null;
  target: FlowTarget | null;
  /** Changes whenever Lean publishes news about the document. */
  leanActivity: unknown;
  /** The bridge no longer holds the document or the session. */
  onDocumentLost: () => void;
  onSessionLost: () => void;
}

export interface ValidationFlowState {
  /** Last observed flow of the target, marked stale as soon as it is outdated. */
  flow: ValidationFlow | null;
  phase: FlowRequestPhase;
  errorMessage: string | null;
  refresh: () => void;
}

const REQUEST_DELAY_MS = 120;
const RETRY_MIN_MS = 500;
const RETRY_MAX_MS = 3000;

const sameTarget = (a: FlowTarget | null, b: FlowTarget | null) =>
  a?.relativePath === b?.relativePath && a?.name === b?.name && a?.occurrence === b?.occurrence;

/**
 * Loads the Flow Map of one declaration and keeps it consistent with Lean: one
 * request at a time, the previous one aborted, its answer ignored in any case.
 */
export function useValidationFlow({
  bridge,
  syncPoint,
  target,
  leanActivity,
  onDocumentLost,
  onSessionLost,
}: UseValidationFlowOptions): ValidationFlowState {
  const [loaded, setLoaded] = useState<{
    flow: ValidationFlow;
    syncPoint: LeanSyncPoint;
    target: FlowTarget;
  } | null>(null);
  const [request, setRequest] = useState<{ phase: FlowRequestPhase; message: string | null }>({
    phase: 'idle',
    message: null,
  });
  const [refreshCount, setRefreshCount] = useState(0);
  const callbacks = useRef({ onDocumentLost, onSessionLost });
  callbacks.current = { onDocumentLost, onSessionLost };

  const targetPath = target?.relativePath;
  const targetName = target?.name;
  const targetOccurrence = target?.occurrence;

  useEffect(() => {
    if (
      !syncPoint ||
      targetPath !== syncPoint.relativePath ||
      targetName === undefined ||
      targetOccurrence === undefined
    ) {
      setRequest({ phase: 'idle', message: null });
      return;
    }
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | null = null;
    let delay = RETRY_MIN_MS;
    const currentTarget = {
      relativePath: targetPath,
      name: targetName,
      occurrence: targetOccurrence,
    };
    const retry = () => {
      timer = setTimeout(() => void run(), delay);
      delay = Math.min(RETRY_MAX_MS, delay * 1.5);
    };

    const run = async () => {
      try {
        const flow = await bridge.getValidationFlow(
          syncPoint.sessionId,
          syncPoint.relativePath,
          {
            declarationName: currentTarget.name,
            occurrence: currentTarget.occurrence,
            version: syncPoint.version,
          },
          controller.signal,
        );
        if (controller.signal.aborted) {
          return;
        }
        if (flow.documentVersion !== syncPoint.version || flow.documentUri !== syncPoint.uri) {
          retry();
          return;
        }
        setLoaded({ flow, syncPoint, target: currentTarget });
        if (flow.elaboration === 'in-progress') {
          setRequest({ phase: 'elaborating', message: null });
          retry();
        } else {
          setRequest({ phase: 'ready', message: null });
        }
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }
        const code = err instanceof BridgeHttpError ? err.code : null;
        const message = err instanceof Error ? err.message : String(err);
        if (code === 'ELABORATION_PENDING') {
          setRequest({ phase: 'elaborating', message: null });
          retry();
        } else if (code === 'DOCUMENT_NOT_OPEN' || code === 'STALE_DOCUMENT') {
          // The bridge and the page disagree on the document: synchronize again.
          setRequest({ phase: 'loading', message: null });
          callbacks.current.onDocumentLost();
        } else if (code === 'SESSION_NOT_FOUND') {
          setRequest({ phase: 'idle', message: null });
          callbacks.current.onSessionLost();
        } else if (code === 'FILE_NOT_FOUND') {
          setRequest({ phase: 'file-missing', message });
        } else if (code === 'DECLARATION_NOT_FOUND') {
          setRequest({ phase: 'declaration-missing', message });
        } else if (code === 'HEADER_FAILED') {
          // Explained by the stages, with the messages of Lean.
          setRequest({ phase: 'header-failed', message: null });
        } else {
          setRequest({ phase: 'error', message });
        }
      }
    };

    setRequest((prev) => (prev.phase === 'ready' ? prev : { phase: 'loading', message: null }));
    timer = setTimeout(() => void run(), REQUEST_DELAY_MS);
    return () => {
      controller.abort();
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [bridge, syncPoint, targetPath, targetName, targetOccurrence, leanActivity, refreshCount]);

  // Decided while rendering, so that no frame shows an outdated status.
  const isFresh =
    loaded !== null &&
    loaded.syncPoint === syncPoint &&
    request.phase !== 'error' &&
    request.phase !== 'file-missing' &&
    request.phase !== 'declaration-missing' &&
    request.phase !== 'header-failed';
  const belongsToTarget = loaded !== null && sameTarget(loaded.target, target);
  const loadedFlow = loaded?.flow ?? null;
  const flow = useMemo(
    () =>
      !loadedFlow || !belongsToTarget ? null : isFresh ? loadedFlow : markFlowStale(loadedFlow),
    [belongsToTarget, isFresh, loadedFlow],
  );

  const refresh = useCallback(() => {
    setRequest({ phase: 'loading', message: null });
    setRefreshCount((count) => count + 1);
  }, []);

  // "Ready" only describes the answer for the current document and target.
  const phase =
    request.phase === 'ready' && !(isFresh && belongsToTarget) ? 'loading' : request.phase;
  return { flow, phase, errorMessage: request.message, refresh };
}

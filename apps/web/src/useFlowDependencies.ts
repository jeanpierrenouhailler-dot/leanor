import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { markFlowStale, type ValidationFlow } from '@lvl/proof-model';
import { BridgeHttpError, type LeanBridgeClient } from './bridgeClient';
import type { FlowTarget, LeanSyncPoint } from './useValidationFlow';

export type DependencyPhase = 'unavailable' | 'idle' | 'running' | 'done' | 'error';

export interface FlowDependenciesState {
  /** The given flow, completed when its dependencies were analysed. */
  flow: ValidationFlow | null;
  phase: DependencyPhase;
  errorCode: string | null;
  analyse: () => void;
  cancel: () => void;
}

interface UseFlowDependenciesOptions {
  bridge: Pick<LeanBridgeClient, 'getValidationFlowWithDependencies'>;
  syncPoint: LeanSyncPoint | null;
  target: FlowTarget | null;
  /** Flow read from the Lean server, already marked stale when outdated. */
  flow: ValidationFlow | null;
}

const keyOf = (target: FlowTarget | null) =>
  target ? `${target.occurrence}:${target.relativePath}:${target.name}` : null;

/**
 * Dependencies are analysed on request only, for one exact document version: an
 * edit or another target cancels the analysis and discards its answer.
 */
export function useFlowDependencies({
  bridge,
  syncPoint,
  target,
  flow,
}: UseFlowDependenciesOptions): FlowDependenciesState {
  const targetKey = keyOf(target);
  const [result, setResult] = useState<{
    flow: ValidationFlow;
    syncPoint: LeanSyncPoint;
    targetKey: string;
  } | null>(null);
  const [request, setRequest] = useState<{ phase: 'idle' | 'running' | 'error'; code?: string }>({
    phase: 'idle',
  });
  const running = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    running.current?.abort();
    running.current = null;
    setRequest({ phase: 'idle' });
  }, []);
  useEffect(() => cancel, [cancel, syncPoint, targetKey]);

  const isReady =
    syncPoint !== null &&
    flow !== null &&
    flow.freshness === 'current' &&
    flow.elaboration === 'complete';

  const analyse = useCallback(() => {
    if (!syncPoint || !target || !targetKey) {
      return;
    }
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setRequest({ phase: 'running' });
    bridge
      .getValidationFlowWithDependencies(
        syncPoint.sessionId,
        syncPoint.relativePath,
        {
          declarationName: target.name,
          occurrence: target.occurrence,
          version: syncPoint.version,
        },
        controller.signal,
      )
      .then((complete) => {
        if (controller.signal.aborted) {
          return;
        }
        if (
          complete.documentVersion !== syncPoint.version ||
          complete.documentUri !== syncPoint.uri
        ) {
          setRequest({ phase: 'error', code: 'STALE_DOCUMENT' });
          return;
        }
        setResult({ flow: complete, syncPoint, targetKey });
        setRequest({ phase: 'idle' });
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setRequest({
            phase: 'error',
            code: err instanceof BridgeHttpError ? (err.code ?? undefined) : undefined,
          });
        }
      });
  }, [bridge, syncPoint, target, targetKey]);

  // Decided while rendering: an answer only ever completes the version it is about.
  const matches = flow !== null && result !== null && result.targetKey === targetKey;
  const isCurrent = matches && isReady && result.syncPoint === syncPoint;
  const isOutdatedCopy =
    matches &&
    flow.freshness === 'stale' &&
    flow.documentVersion === result.flow.documentVersion &&
    flow.documentUri === result.flow.documentUri;
  const completeFlow = useMemo(
    () => (isCurrent ? result!.flow : isOutdatedCopy ? markFlowStale(result!.flow) : flow),
    [flow, isCurrent, isOutdatedCopy, result],
  );

  return {
    flow: completeFlow,
    phase:
      request.phase === 'running'
        ? 'running'
        : isCurrent
          ? 'done'
          : !isReady
            ? 'unavailable'
            : request.phase,
    errorCode: request.phase === 'error' ? (request.code ?? 'UNKNOWN') : null,
    analyse,
    cancel,
  };
}

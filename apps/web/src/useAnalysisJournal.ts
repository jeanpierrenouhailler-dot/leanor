import { useEffect, useRef, useState } from 'react';
import {
  appendEvent,
  type AnalysisEvent,
  type AnalysisEventKind,
  type ValidationFlow,
} from '@lvl/proof-model';
import type { ExplorerSyncState } from './components/ExplorerView';
import type { DependencyPhase } from './useFlowDependencies';

interface JournalInput {
  /** The declaration followed; another one has its own journal. */
  key: string | null;
  syncState: ExplorerSyncState;
  dependencyPhase: DependencyPhase;
  flow: ValidationFlow | null;
  /** Version of the text Lean holds. */
  documentVersion: number | null;
}

/**
 * Journal of what the application saw happen while Lean worked on a declaration,
 * each event dated when it was seen. Kept for the session, one per declaration.
 */
export function useAnalysisJournal({
  key,
  syncState,
  dependencyPhase,
  flow,
  documentVersion,
}: JournalInput): AnalysisEvent[] {
  const [journals] = useState(() => new Map<string, AnalysisEvent[]>());
  const [, setRevision] = useState(0);
  const previous = useRef<{
    key: string | null;
    syncState: ExplorerSyncState | null;
    phase: DependencyPhase | null;
    flowAt: string | null;
    version: number | null;
  }>({ key: null, syncState: null, phase: null, flowAt: null, version: null });

  useEffect(() => {
    if (!key) {
      return;
    }
    const before =
      previous.current.key === key
        ? previous.current
        : { key, syncState: null, phase: null, flowAt: null, version: null };
    let journal = journals.get(key) ?? [];
    const at = new Date().toISOString();
    let count = 0;
    const record = (
      kind: AnalysisEventKind,
      change: Partial<Pick<AnalysisEvent, 'detail' | 'documentVersion'>> = {},
    ) => {
      count += 1;
      journal = appendEvent(journal, {
        id: `observed:${at}:${kind}:${count}`,
        kind,
        origin: 'observed',
        at,
        documentVersion: change.documentVersion ?? documentVersion,
        nodeId: null,
        stageId: null,
        detail: change.detail ?? null,
      });
    };
    if (before.version !== null && documentVersion !== null && documentVersion !== before.version) {
      record('text-changed');
    }
    if (syncState !== before.syncState) {
      if (syncState === 'syncing') record('sync-started');
      if (syncState === 'elaborating') record('elaborating');
    }
    if (flow && flow.freshness === 'current' && flow.capturedAt !== before.flowAt) {
      record('flow-received', {
        documentVersion: flow.documentVersion,
        detail: flow.dependencies ? 'dependencies' : flow.elaboration,
      });
    }
    if (dependencyPhase !== before.phase) {
      if (dependencyPhase === 'running') {
        record('analysis-started');
      } else if (before.phase === 'running') {
        record(
          dependencyPhase === 'done'
            ? 'analysis-finished'
            : dependencyPhase === 'error'
              ? 'analysis-failed'
              : 'analysis-cancelled',
        );
      }
    }
    previous.current = {
      key,
      syncState,
      phase: dependencyPhase,
      flowAt: flow?.freshness === 'current' ? flow.capturedAt : before.flowAt,
      version: documentVersion ?? before.version,
    };
    if (journal !== journals.get(key)) {
      journals.set(key, journal);
      setRevision((revision) => revision + 1);
    }
  }, [dependencyPhase, documentVersion, flow, journals, key, syncState]);

  return key ? (journals.get(key) ?? []) : [];
}

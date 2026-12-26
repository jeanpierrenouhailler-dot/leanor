import { useCallback, useEffect, useRef, useState } from 'react';
import {
  appendEvent,
  parseStoredJournals,
  serializeJournals,
  type AnalysisEvent,
  type AnalysisEventKind,
  type StoredJournal,
  type ValidationFlow,
} from '@lvl/proof-model';
import type { ExplorerSyncState } from './components/ExplorerView';
import type { DependencyPhase } from './useFlowDependencies';

/** Where the journals are kept between two runs of the application. */
export const JOURNAL_STORAGE_KEY = 'lvl.cockpit.journals.v1';

/** This run of the application: its events are told apart from the saved ones. */
export const RUN_ID = `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

interface JournalInput {
  /** The declaration followed; another one has its own journal. */
  key: string | null;
  syncState: ExplorerSyncState;
  dependencyPhase: DependencyPhase;
  flow: ValidationFlow | null;
  /** Version of the text Lean holds. */
  documentVersion: number | null;
  /** Saved journals; none in tests or when the browser refuses storage. */
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  /** Tells this run apart; given by tests. */
  session?: string;
}

export interface AnalysisJournal {
  events: AnalysisEvent[];
  /** This run of the application. */
  session: string;
  /** Every journal kept, for the project cockpit. */
  all: StoredJournal[];
  /** Forgets the journal of the declaration followed, saved copy included. */
  clear: () => void;
  /** Forgets every saved journal. */
  clearAll: () => void;
}

const defaultStorage = (): JournalInput['storage'] => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

/**
 * Journal of what the application saw happen while Lean worked on a declaration,
 * each event dated when it was seen and tagged with the run that saw it. Kept on
 * this computer between runs (observed events only), one per declaration.
 */
export function useAnalysisJournal({
  key,
  syncState,
  dependencyPhase,
  flow,
  documentVersion,
  storage = defaultStorage(),
  session = RUN_ID,
}: JournalInput): AnalysisJournal {
  const storageRef = useRef(storage);
  const [journals] = useState(() => {
    const map = new Map<string, StoredJournal>();
    try {
      for (const journal of parseStoredJournals(
        storageRef.current?.getItem(JOURNAL_STORAGE_KEY) ?? null,
      )) {
        map.set(journal.key, journal);
      }
    } catch {
      // Storage refused: the journal lives for this run only.
    }
    return map;
  });
  const [, setRevision] = useState(0);
  const previous = useRef<{
    key: string | null;
    syncState: ExplorerSyncState | null;
    phase: DependencyPhase | null;
    flowAt: string | null;
    version: number | null;
  }>({ key: null, syncState: null, phase: null, flowAt: null, version: null });

  const save = useCallback(() => {
    try {
      storageRef.current?.setItem(JOURNAL_STORAGE_KEY, serializeJournals([...journals.values()]));
    } catch {
      // Full or refused: nothing is lost for this run.
    }
  }, [journals]);

  useEffect(() => {
    if (!key) {
      return;
    }
    const before =
      previous.current.key === key
        ? previous.current
        : { key, syncState: null, phase: null, flowAt: null, version: null };
    const stored = journals.get(key);
    let journal = stored?.events ?? [];
    const at = new Date().toISOString();
    let count = 0;
    const record = (
      kind: AnalysisEventKind,
      change: Partial<Pick<AnalysisEvent, 'detail' | 'documentVersion'>> = {},
    ) => {
      count += 1;
      const next = appendEvent(
        // A repeat is only skipped within this run.
        journal.filter((event) => (event.session ?? null) === session),
        {
          id: `observed:${session}:${at}:${kind}:${count}`,
          kind,
          origin: 'observed',
          at,
          documentVersion: change.documentVersion ?? documentVersion,
          nodeId: null,
          stageId: null,
          detail: change.detail ?? null,
          session,
        },
      );
      const added = next[next.length - 1];
      if (added && !journal.includes(added)) {
        journal = [...journal, added].slice(-200);
      }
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
    if (journal !== (stored?.events ?? [])) {
      journals.set(key, { key, updatedAt: at, events: journal });
      save();
      setRevision((revision) => revision + 1);
    }
  }, [dependencyPhase, documentVersion, flow, journals, key, save, session, syncState]);

  const clear = useCallback(() => {
    if (!key) return;
    journals.delete(key);
    save();
    setRevision((revision) => revision + 1);
  }, [journals, key, save]);

  const clearAll = useCallback(() => {
    journals.clear();
    try {
      storageRef.current?.removeItem(JOURNAL_STORAGE_KEY);
    } catch {
      // Nothing saved to remove.
    }
    setRevision((revision) => revision + 1);
  }, [journals]);

  return {
    events: key ? (journals.get(key)?.events ?? []) : [],
    session,
    all: [...journals.values()],
    clear,
    clearAll,
  };
}

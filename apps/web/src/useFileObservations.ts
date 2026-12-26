import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  observedFileOf,
  parseStoredObservations,
  serializeObservations,
  type ObservedFile,
  type ProjectGraph,
  type StoredObservedFile,
} from '@lvl/proof-model';

/** Where the observations of files are kept between two runs of the application. */
export const OBSERVATION_STORAGE_KEY = 'lvl.cockpit.files.v1';

interface SeenFile {
  observation: Omit<ObservedFile, 'freshness'>;
  /** Lean session whose answer it is. */
  sessionId: string;
  /** Size of the file on disk when Lean answered; another size means another text. */
  sizeBytes: number | null;
  /** The map was of the text Lean held then. */
  wasCurrent: boolean;
}

interface Input {
  projectRoot: string | null;
  sessionId: string | null;
  /** The map of the open file, as the file map hook gives it. */
  fileGraph: ProjectGraph | null;
  files: ReadonlyArray<{ relativePath: string; sizeBytes?: number }>;
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
}

const defaultStorage = (): Input['storage'] => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

/**
 * Every file map read for the project: those of this run, `current` while the same
 * Lean session holds a text of the same size, otherwise `stale`; and those kept from
 * earlier runs, always `earlier`. Never a status the maps did not give.
 */
export function useFileObservations({
  projectRoot,
  sessionId,
  fileGraph,
  files,
  storage = defaultStorage(),
}: Input): { observations: ObservedFile[]; forget: () => void } {
  const [seen, setSeen] = useState(() => new Map<string, SeenFile>());
  const [stored, setStored] = useState<StoredObservedFile[]>(() => {
    try {
      return parseStoredObservations(storage?.getItem(OBSERVATION_STORAGE_KEY) ?? null);
    } catch {
      return [];
    }
  });
  const sizeOf = useCallback(
    (path: string) => files.find((file) => file.relativePath === path)?.sizeBytes ?? null,
    [files],
  );

  useEffect(() => {
    if (!fileGraph || !projectRoot || !sessionId) return;
    const observation = observedFileOf(fileGraph);
    if (!observation) return;
    const { freshness, ...rest } = observation;
    const key = JSON.stringify([projectRoot, observation.relativePath]);
    setSeen((previous) => {
      const known = previous.get(key);
      if (
        known &&
        known.observation.capturedAt === rest.capturedAt &&
        known.sessionId === sessionId
      ) {
        return previous;
      }
      const next = new Map(previous);
      next.set(key, {
        observation: rest,
        sessionId,
        sizeBytes: sizeOf(observation.relativePath),
        wasCurrent: freshness === 'current',
      });
      return next;
    });
    if (freshness === 'current') {
      setStored((previous) => {
        const next = [
          { ...rest, projectRoot },
          ...previous.filter(
            (entry) =>
              !(entry.projectRoot === projectRoot && entry.relativePath === rest.relativePath),
          ),
        ];
        try {
          storage?.setItem(OBSERVATION_STORAGE_KEY, serializeObservations(next));
        } catch {
          // Full or refused: the observation lives for this run only.
        }
        return next;
      });
    }
    // `storage` is a stable browser object; the map alone decides.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileGraph, projectRoot, sessionId, sizeOf]);

  const observations = useMemo(() => {
    if (!projectRoot) return [];
    const result: ObservedFile[] = [];
    const thisRun = new Set<string>();
    for (const [key, entry] of seen) {
      const [root] = JSON.parse(key) as [string, string];
      if (root !== projectRoot) continue;
      thisRun.add(entry.observation.relativePath);
      const sameText =
        entry.sizeBytes === null || entry.sizeBytes === sizeOf(entry.observation.relativePath);
      result.push({
        ...entry.observation,
        freshness:
          entry.wasCurrent && entry.sessionId === sessionId && sameText ? 'current' : 'stale',
      });
    }
    for (const entry of stored) {
      if (entry.projectRoot !== projectRoot || thisRun.has(entry.relativePath)) continue;
      const { projectRoot: _root, ...rest } = entry;
      result.push({ ...rest, freshness: 'earlier' });
    }
    return result;
  }, [projectRoot, seen, sessionId, sizeOf, stored]);

  const forget = useCallback(() => {
    setSeen(new Map());
    setStored((previous) => {
      const next = previous.filter((entry) => entry.projectRoot !== projectRoot);
      try {
        storage?.setItem(OBSERVATION_STORAGE_KEY, serializeObservations(next));
      } catch {
        // Nothing to do: the run forgets anyway.
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectRoot]);

  return { observations, forget };
}

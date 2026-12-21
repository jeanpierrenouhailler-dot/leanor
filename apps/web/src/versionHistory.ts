import { recordVersion, type ValidationFlow } from '@lvl/proof-model';

/**
 * Versions of the declarations, kept on this computer after the app closes. They
 * only feed the comparison: a verdict read from here is dated, never current.
 */
const DATABASE = 'lvl-version-history';
const STORE = 'versions';
/** Raise it when `ValidationFlow` changes: older records are then ignored. */
const FORMAT = 1;
const MAX_DECLARATIONS = 200;

interface HistoryRecord {
  key: string;
  format: number;
  savedAt: number;
  versions: ValidationFlow[];
}

const settled = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB'));
  });

async function withStore<T>(
  mode: IDBTransactionMode,
  use: (store: IDBObjectStore) => Promise<T>,
): Promise<T> {
  const opening = indexedDB.open(DATABASE, 1);
  opening.onupgradeneeded = () =>
    opening.result.createObjectStore(STORE, { keyPath: 'key' }).createIndex('savedAt', 'savedAt');
  const database = await settled(opening);
  try {
    const transaction = database.transaction(STORE, mode);
    const done = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB'));
    });
    const [result] = await Promise.all([use(transaction.objectStore(STORE)), done]);
    return result;
  } finally {
    database.close();
  }
}

const isFlow = (value: unknown): value is ValidationFlow => {
  const flow = value as Partial<ValidationFlow> | null;
  return (
    typeof flow === 'object' &&
    flow !== null &&
    typeof flow.capturedAt === 'string' &&
    typeof flow.rootNodeId === 'string' &&
    Array.isArray(flow.nodes) &&
    Array.isArray(flow.edges) &&
    Array.isArray(flow.stages)
  );
};

/** Versions kept for a declaration, oldest first. Empty when nothing is readable. */
export async function loadVersions(key: string): Promise<ValidationFlow[]> {
  try {
    const record = await withStore('readonly', (store) =>
      settled(store.get(key) as IDBRequest<HistoryRecord | undefined>),
    );
    return record?.format === FORMAT && Array.isArray(record.versions)
      ? record.versions.filter(isFlow)
      : [];
  } catch {
    return [];
  }
}

/** Resolves to false when the browser refused: the history then lasts for the session. */
export async function saveVersions(
  key: string,
  versions: readonly ValidationFlow[],
): Promise<boolean> {
  try {
    await withStore('readwrite', async (store) => {
      const record: HistoryRecord = {
        key,
        format: FORMAT,
        savedAt: Date.now(),
        versions: [...versions],
      };
      await settled(store.put(record));
      const extra = (await settled(store.count())) - MAX_DECLARATIONS;
      if (extra > 0) {
        const oldest = await settled(store.index('savedAt').getAllKeys(null, extra));
        oldest.forEach((old) => store.delete(old));
      }
    });
    return true;
  } catch {
    return false;
  }
}

/** Forgets one declaration, or all of them. */
export async function clearVersions(key: string | null): Promise<boolean> {
  try {
    await withStore('readwrite', (store) =>
      settled(key === null ? store.clear() : store.delete(key)),
    );
    return true;
  } catch {
    return false;
  }
}

/** The kept versions, followed by those of this session they do not hold yet. */
export function mergeVersions(
  kept: readonly ValidationFlow[],
  session: readonly ValidationFlow[],
): readonly ValidationFlow[] {
  const known = new Set(kept.map((flow) => flow.capturedAt));
  return session.filter((flow) => !known.has(flow.capturedAt)).reduce(recordVersion, kept);
}

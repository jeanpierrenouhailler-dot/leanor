import { useEffect, useRef, useState } from 'react';
import type { DocumentPosition, LeanWidgetView } from '@lvl/proof-model';

/** Time for the cursor to rest before Lean is asked. */
const DELAY_MS = 300;
const NONE: LeanWidgetView[] = [];

/**
 * Widgets of Lean at the cursor. Asked again for each position and document
 * version; an answer for anything else is dropped, never shown.
 */
export function useLeanWidgets(
  /** Version of the document Lean holds; null while the text differs from it. */
  subject: { sessionId: string; relativePath: string; version: number } | null,
  position: DocumentPosition,
  request: (
    subject: { sessionId: string; relativePath: string; version: number },
    position: DocumentPosition,
    signal: AbortSignal,
  ) => Promise<LeanWidgetView[]>,
): LeanWidgetView[] {
  const { line, character } = position;
  const key = subject
    ? JSON.stringify([subject.sessionId, subject.relativePath, subject.version, line, character])
    : null;
  const [answer, setAnswer] = useState<{ key: string; widgets: LeanWidgetView[] } | null>(null);
  const latest = useRef({ subject, request });
  latest.current = { subject, request };

  useEffect(() => {
    if (!key) {
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      latest.current
        .request(latest.current.subject!, { line, character }, controller.signal)
        .then((widgets) => {
          if (!controller.signal.aborted) {
            setAnswer({ key, widgets });
          }
        })
        // Widgets are an addition: the proof state reports the state of the engine. When
        // Lean has not finished, `subject` changes at the end and they are asked again.
        .catch(() => undefined);
    }, DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [character, key, line]);

  return answer && answer.key === key ? answer.widgets : NONE;
}

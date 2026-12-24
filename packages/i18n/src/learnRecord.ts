import recorded from './learnRecorded.json';
import type { LearnRecord, LearnRecordedExample } from './learnExamples';

/** Lean's answers to the tutorial examples, recorded by `npm run tutorial:check -- --record`. */
export const learnRecord = recorded as LearnRecord;

/** The recorded answer for an example; examples with one code are recorded once, as `fr`. */
export function recordedAnswer(id: string, locale: 'fr' | 'en'): LearnRecordedExample | null {
  const entry = learnRecord.examples[id];
  return entry?.[locale] ?? entry?.fr ?? null;
}

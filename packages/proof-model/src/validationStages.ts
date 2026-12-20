import type { Diagnostic, DocumentPosition } from './types';
import type {
  FlowElaboration,
  FlowOutcome,
  FlowProvenance,
  FlowStage,
  FlowStageId,
  FlowStageMessage,
  FlowStageReason,
  LeanConstantKind,
} from './validationFlow';

/** One error of Lean, as raised while processing the command of a declaration. */
export interface ObservedError {
  position: DocumentPosition;
  text: string;
  /** Lean itself marked the error as being about an unknown name. */
  unknownName: boolean;
}

/** Errors of one command, the parser's kept apart from the elaborator's. */
export interface CommandObservation {
  /** False for the Lean versions that do not mark errors about unknown names. */
  marksUnknownNames: boolean;
  parse: ObservedError[];
  elaboration: ObservedError[];
}

/** Answer of the kernel when given the declaration again. */
export type KernelObservation =
  | { verdict: 'accepted' | 'unknown' }
  | {
      verdict: 'refused';
      /** Refused constant: the declaration itself or one it relies on. */
      constant: string;
      text: string;
    };

/** What Lean recorded for a declaration, in terms of the stages. */
export interface TermObservation {
  name: string;
  kind: LeanConstantKind;
  /** False for constants without a body, such as axioms. */
  hasValue: boolean;
  /** The statement or the proof itself contains a `sorry`, not only what it uses. */
  incomplete: boolean;
  /** A `sorry` is reached directly or through what the declaration uses. */
  reliesOnSorry: boolean;
  kernel: KernelObservation;
}

type Result = Pick<FlowStage, 'outcome' | 'reason'> &
  Partial<Pick<FlowStage, 'messages' | 'constantName'>>;

const STAGES: readonly FlowStageId[] = [
  'reading',
  'parsing',
  'resolution',
  'elaboration',
  'term',
  'kernel',
  'diagnostics',
];

const result = (
  outcome: FlowOutcome,
  reason: FlowStageReason,
  messages: FlowStageMessage[] = [],
): Result => ({ outcome, reason, messages });

const UNAVAILABLE: FlowProvenance = {
  category: 'unavailable',
  origin: 'app-derived',
  sources: [],
  rule: 'stage-unobserved',
};

const stage = (id: FlowStageId, value: Result, provenance: FlowProvenance): FlowStage => ({
  id,
  messages: [],
  constantName: null,
  ...value,
  provenance: value.outcome === 'not-observable' ? UNAVAILABLE : provenance,
});

const fromServer = (sources: FlowProvenance['sources']): FlowProvenance => ({
  category: 'lean-computed',
  origin: 'app-derived',
  sources,
  rule: 'stage-from-server',
});

const messagesOf = (diagnostics: Diagnostic[]): FlowStageMessage[] =>
  diagnostics.map((diagnostic) => ({
    position: diagnostic.range.start,
    text: diagnostic.message,
    severity: diagnostic.severity === 'error' ? 'error' : 'warning',
  }));

/**
 * Stages as far as the Lean server tells them. It merges the errors of the parser
 * and of the elaborator: an error leaves its stage unknown until the analysis.
 */
export function serverStages(input: {
  elaboration: FlowElaboration;
  /** Errors and warnings located in the declaration. */
  errors: Diagnostic[];
  warnings: Diagnostic[];
  /** Lean reports an error right after the declaration. */
  hasAdjacentError: boolean;
  /** Lean knows the declaration (hover on its name). */
  isKnown: boolean;
}): FlowStage[] {
  const { errors, warnings, elaboration } = input;
  const isDone = elaboration === 'complete';
  const hidden: Result = !isDone
    ? result('pending', 'elaborating')
    : errors.length > 0 || input.hasAdjacentError
      ? result('not-observable', 'origin-needs-analysis')
      : result('confirmed', 'no-error-reported');
  const results: Record<FlowStageId, Result> = {
    // Lean lists a declaration only after having loaded the imports.
    reading: result('confirmed', 'imports-loaded'),
    parsing: hidden,
    resolution: hidden,
    elaboration:
      hidden.outcome === 'confirmed' && !input.isKnown
        ? result('not-observable', 'needs-analysis')
        : hidden,
    term: result('not-observable', 'needs-analysis'),
    kernel: result('not-observable', 'needs-analysis'),
    diagnostics:
      errors.length > 0
        ? result('failed', 'errors-reported', messagesOf([...errors, ...warnings]))
        : isDone
          ? result('confirmed', 'no-error-reported', messagesOf(warnings))
          : result('pending', 'elaborating'),
  };
  return STAGES.map((id) =>
    stage(
      id,
      results[id],
      fromServer(
        id === 'reading' ? ['documentSymbol', 'fileProgress'] : ['diagnostics', 'fileProgress'],
      ),
    ),
  );
}

/** Lean gave up on the header of the file: no declaration was ever looked at. */
export function headerFailureStages(diagnostics: Diagnostic[]): FlowStage[] {
  const errors = messagesOf(diagnostics.filter((diagnostic) => diagnostic.severity === 'error'));
  return STAGES.map((id) =>
    stage(
      id,
      id === 'reading'
        ? result('failed', 'header-failed', errors)
        : id === 'diagnostics'
          ? result('failed', 'errors-reported', errors)
          : result('not-applicable', 'stopped-before'),
      fromServer(['fileProgress', 'diagnostics']),
    ),
  );
}

const errorMessages = (errors: ObservedError[]): FlowStageMessage[] =>
  errors.map(({ position, text }) => ({ position, text, severity: 'error' }));

/** Parsing, names and elaboration: independent facts, since Lean goes on after an error. */
function commandResults(
  command: CommandObservation,
): Record<'parsing' | 'resolution' | 'elaboration', Result> {
  const { parse, elaboration } = command;
  const names = elaboration.filter((error) => error.unknownName);
  const others = elaboration.filter((error) => !error.unknownName);
  return {
    parsing:
      parse.length > 0
        ? result('failed', 'syntax-errors', errorMessages(parse))
        : result('confirmed', 'parsed'),
    resolution:
      names.length > 0
        ? result('failed', 'unknown-names', errorMessages(names))
        : elaboration.length > 0
          ? result(
              'not-observable',
              command.marksUnknownNames ? 'names-after-error' : 'names-not-marked',
            )
          : parse.length > 0
            ? result('not-observable', 'partial-syntax')
            : result('confirmed', 'names-resolved'),
    elaboration:
      others.length > 0
        ? result('failed', 'elaboration-errors', errorMessages(others))
        : names.length > 0
          ? result('failed', 'elaboration-unknown-names')
          : parse.length > 0
            ? result('not-observable', 'partial-syntax')
            : result('confirmed', 'elaborated'),
  };
}

export function termResult(term: TermObservation): Result {
  return !term.hasValue
    ? result('not-applicable', 'no-body')
    : term.incomplete
      ? result('failed', 'term-with-hole')
      : result('confirmed', 'term-complete');
}

/**
 * The kernel accepts a term with a `sorry`: saying so would pass for a proof, so
 * the stage does not apply. A refusal counts in every case.
 */
export function kernelResult(term: TermObservation): Result {
  const { kernel } = term;
  if (kernel.verdict === 'refused') {
    return {
      ...result(
        'failed',
        kernel.constant === term.name ? 'kernel-refused' : 'kernel-refused-dependency',
        kernel.text ? [{ position: null, text: kernel.text, severity: 'error' }] : [],
      ),
      constantName: kernel.constant,
    };
  }
  if (term.kind === 'axiom') {
    return result('not-applicable', 'no-body');
  }
  if (term.reliesOnSorry) {
    return result('not-applicable', 'incomplete-proof');
  }
  return kernel.verdict === 'accepted'
    ? result('confirmed', 'kernel-accepted')
    : result('not-observable', 'kernel-undecided');
}

/** Completes the stages with the analysis of the same document version. Pure. */
export function analysedStages(
  stages: FlowStage[],
  command: CommandObservation | null,
  term: TermObservation | null,
): FlowStage[] {
  const failed = command !== null && command.parse.length + command.elaboration.length > 0;
  const missing = failed
    ? result('not-applicable', 'no-term-after-error')
    : result('not-observable', 'no-constant');
  const results: Partial<Record<FlowStageId, Result>> = {
    // Without the command, the server's answer still holds.
    ...(command ? commandResults(command) : {}),
    term: term ? termResult(term) : missing,
    kernel: term ? kernelResult(term) : missing,
  };
  return stages.map((current) => {
    const value = results[current.id];
    if (!value) {
      return current.reason === 'origin-needs-analysis'
        ? stage(current.id, result('not-observable', 'not-located'), UNAVAILABLE)
        : current;
    }
    return stage(
      current.id,
      value,
      current.id === 'kernel'
        ? {
            category: 'lean-direct',
            origin: 'lean-cli',
            sources: ['kernelReplay'],
            rule: 'stage-from-kernel',
          }
        : {
            category: 'lean-computed',
            origin: 'app-derived',
            sources: [current.id === 'term' ? 'leanEnvironment' : 'commandMessages'],
            rule: 'stage-from-analysis',
          },
    );
  });
}

/** What the running analysis is about to tell is under way, not unobservable. */
export const stagesUnderAnalysis = (stages: FlowStage[]): FlowStage[] =>
  stages.map((current) =>
    current.reason === 'needs-analysis' || current.reason === 'origin-needs-analysis'
      ? { ...current, outcome: 'pending', reason: 'analysing' }
      : current,
  );

/** Nothing is confirmed any more once the source changed. */
export const staleStages = (stages: FlowStage[]): FlowStage[] =>
  stages.map((current) => stage(current.id, result('not-observable', 'stale'), UNAVAILABLE));

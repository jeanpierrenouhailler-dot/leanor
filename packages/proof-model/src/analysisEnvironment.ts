/**
 * What the second run of Lean (the dependency probe) shares with the Lean session
 * whose diagnostics the reader sees, and how far its kernel check reaches. Pure.
 *
 * The probe elaborates the text again to read constants, axioms and the kernel's
 * answer. Its answer describes the session's result only when both ran the same
 * Lean with the same options: otherwise nothing it confirms is presented as
 * confirmed.
 */

/** An option Lake gives a file (`leanOptions` of the lakefile). */
export interface LakeOption {
  name: string;
  value: boolean | number | string;
}

export type EnvironmentDifference =
  /** The probe ran another Lean than the session (toolchain changed since?). */
  | 'lean-version'
  /** The session's Lean version is not known. */
  | 'session-version-unknown'
  /** Lake did not say which options it gives the file. */
  | 'options-unread'
  /** Lake gives options the probe did not apply. */
  | 'options-not-applied'
  /** The lakefile, lean-toolchain or lake-manifest.json changed since Lean opened the file. */
  | 'project-config-changed'
  /** Another source of the project changed on disk since Lean opened the file. */
  | 'sources-changed';

export interface AnalysisEnvironment {
  /** As `lean --version` answered for the session, e.g. "Lean (version 4.14.0, …)". */
  sessionLeanVersion: string | null;
  /** `Lean.versionString` of the probe, e.g. "4.14.0". */
  probeLeanVersion: string;
  /** Options Lake gives the file; empty without Lake, null when unread. */
  lakeOptions: LakeOption[] | null;
  /** Names of the options the probe applied. */
  appliedOptions: string[];
  /** Project files changed on disk since Lean opened the analysed file. */
  changedSinceOpen: string[];
  status: 'equivalent' | 'different' | 'unknown';
  differences: EnvironmentDifference[];
  /** The lakefile turns the kernel check off (`debug.skipKernelTC`). */
  kernelSkippedByLake: boolean;
}

/** How far the kernel check reached for the imported constants. */
export interface KernelScope {
  /** Lake's build folder was found: modules of the project can be told apart. */
  projectBuild: boolean;
  /** Theorems, definitions and axioms of the project's modules given again to the kernel. */
  projectChecked: number;
  /** Constants of the project's modules that cannot be (inductive types…), first names. */
  projectNotChecked: string[];
  projectNotCheckedCount: number;
  /** Ones left undecided (time limit, compiled code), first names. */
  undecided: string[];
  undecidedCount: number;
  /** Constants of libraries (Lean, Mathlib…) taken as compiled, without a check. */
  libraryConstants: number;
}

export const SKIP_KERNEL_OPTION = 'debug.skipKernelTC';

/** Files that decide how Lake builds and Lean elaborates the project. */
export const PROJECT_CONFIG_FILES: readonly string[] = [
  'lakefile.lean',
  'lakefile.toml',
  'lean-toolchain',
  'lake-manifest.json',
];
const isProjectConfig = (file: string) => PROJECT_CONFIG_FILES.includes(file);

const versionOf = (session: string): string | null =>
  /version ([^,\s)]+)/.exec(session)?.[1] ?? null;

export function describeEnvironment(input: {
  sessionLeanVersion: string | null;
  probeLeanVersion: string;
  lakeOptions: LakeOption[] | null;
  appliedOptions: string[];
  /** Paths changed since the session opened the file; omitted when not followed. */
  changedSinceOpen?: string[];
}): AnalysisEnvironment {
  const changed = input.changedSinceOpen ?? [];
  const differences: EnvironmentDifference[] = [];
  let unknown = false;
  const session = input.sessionLeanVersion ? versionOf(input.sessionLeanVersion) : null;
  if (session === null) {
    differences.push('session-version-unknown');
    unknown = true;
  } else if (session !== input.probeLeanVersion) {
    differences.push('lean-version');
  }
  if (input.lakeOptions === null) {
    differences.push('options-unread');
    unknown = true;
  } else {
    const applied = new Set(input.appliedOptions);
    if (input.lakeOptions.some((option) => !applied.has(option.name))) {
      differences.push('options-not-applied');
    }
  }
  if (changed.some(isProjectConfig)) {
    differences.push('project-config-changed');
  }
  if (changed.some((file) => !isProjectConfig(file))) {
    differences.push('sources-changed');
  }
  const different = differences.some(
    (difference) =>
      difference === 'lean-version' ||
      difference === 'options-not-applied' ||
      difference === 'project-config-changed' ||
      difference === 'sources-changed',
  );
  return {
    ...input,
    changedSinceOpen: changed,
    status: different ? 'different' : unknown ? 'unknown' : 'equivalent',
    differences,
    kernelSkippedByLake: (input.lakeOptions ?? []).some(
      (option) => option.name === SKIP_KERNEL_OPTION && option.value === true,
    ),
  };
}

/** The text may turn the kernel check off for some of its declarations. */
export const mentionsSkipKernel = (text: string): boolean => text.includes('skipKernelTC');

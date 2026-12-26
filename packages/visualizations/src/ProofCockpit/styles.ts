import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Clock,
  EyeOff,
  HelpCircle,
  MinusCircle,
  PauseCircle,
  ShieldCheck,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import type { CockpitVerdict, FlowStatus, PipelineState } from '@lvl/proof-model';

export interface Tone {
  icon: LucideIcon;
  /** Text colour, readable on the card background in both themes. */
  text: string;
  /** Soft background and border of a card or chip. */
  surface: string;
  /** Fill of a mark in a chart (3:1 against the background at least). */
  fill: string;
  stroke: string;
}

const GREEN: Omit<Tone, 'icon'> = {
  text: 'text-emerald-800 dark:text-emerald-300',
  surface: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800',
  fill: 'fill-emerald-600 dark:fill-emerald-400',
  stroke: 'stroke-emerald-600 dark:stroke-emerald-400',
};
const RED: Omit<Tone, 'icon'> = {
  text: 'text-red-800 dark:text-red-300',
  surface: 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800',
  fill: 'fill-red-600 dark:fill-red-400',
  stroke: 'stroke-red-600 dark:stroke-red-400',
};
const AMBER: Omit<Tone, 'icon'> = {
  text: 'text-amber-900 dark:text-amber-300',
  surface: 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700',
  fill: 'fill-amber-600 dark:fill-amber-400',
  stroke: 'stroke-amber-600 dark:stroke-amber-400',
};
const BLUE: Omit<Tone, 'icon'> = {
  text: 'text-blue-800 dark:text-blue-300',
  surface: 'bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800',
  fill: 'fill-blue-600 dark:fill-blue-400',
  stroke: 'stroke-blue-600 dark:stroke-blue-400',
};
const GREY: Omit<Tone, 'icon'> = {
  text: 'text-slate-700 dark:text-slate-300',
  surface: 'bg-slate-50 dark:bg-slate-800/60 border-slate-300 dark:border-slate-700',
  fill: 'fill-slate-500 dark:fill-slate-400',
  stroke: 'stroke-slate-500 dark:stroke-slate-400',
};

/** Green only for what Lean confirmed; an icon and a word go with every colour. */
export const PIPELINE_TONES: Record<PipelineState, Tone> = {
  confirmed: { icon: CheckCircle2, ...GREEN },
  failed: { icon: XCircle, ...RED },
  running: { icon: CircleDashed, ...BLUE },
  waiting: { icon: Clock, ...GREY },
  interrupted: { icon: PauseCircle, ...AMBER },
  incomplete: { icon: AlertTriangle, ...AMBER },
  'not-applicable': { icon: MinusCircle, ...GREY },
  'not-observable': { icon: EyeOff, ...GREY },
};

export const VERDICT_TONES: Record<CockpitVerdict, Tone> = {
  'kernel-validated': { icon: ShieldCheck, ...GREEN },
  'accepted-unconfirmed': { icon: HelpCircle, ...BLUE },
  reservations: { icon: AlertTriangle, ...AMBER },
  failed: { icon: XCircle, ...RED },
  'in-progress': { icon: CircleDashed, ...BLUE },
  stale: { icon: Clock, ...GREY },
  'header-failed': { icon: XCircle, ...RED },
  'not-a-proof': { icon: MinusCircle, ...GREY },
  unknown: { icon: EyeOff, ...GREY },
};

export const STATUS_TONES: Record<FlowStatus, Tone> = {
  validated: { icon: CheckCircle2, ...GREEN },
  'in-progress': { icon: CircleDashed, ...BLUE },
  error: { icon: XCircle, ...RED },
  warning: { icon: AlertTriangle, ...AMBER },
  unverified: { icon: HelpCircle, ...GREY },
  'not-applicable': { icon: MinusCircle, ...GREY },
  pedagogical: { icon: HelpCircle, ...GREY },
  ai: { icon: HelpCircle, ...GREY },
};

export const CARD =
  'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm';

export const fill = (template: string, values: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? `{${key}}`));

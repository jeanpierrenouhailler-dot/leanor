import React from 'react';
import type { FlowDictionary } from '@lvl/i18n';
import type { FlowProvenanceCategory, FlowStatus } from '@lvl/proof-model';
import { FlowStatusBadge } from './presentation';

const STATUSES: FlowStatus[] = [
  'validated',
  'in-progress',
  'error',
  'warning',
  'unverified',
  'not-applicable',
  'pedagogical',
  'ai',
];
const PROVENANCES: FlowProvenanceCategory[] = [
  'lean-direct',
  'lean-computed',
  'unavailable',
  'pedagogical',
  'ai-proposal',
];

export const FlowLegend: React.FC<{ t: FlowDictionary }> = ({ t }) => (
  <details className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
    <summary className="px-4 py-3 text-sm font-semibold cursor-pointer text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600">
      {t.legend.title}
    </summary>
    <div className="px-4 pb-4 grid gap-4 md:grid-cols-2 text-xs text-slate-700 dark:text-slate-300">
      <section>
        <h3 className="font-semibold mb-2">{t.legend.statuses}</h3>
        <dl className="space-y-1.5">
          {STATUSES.map((status) => (
            <div key={status} className="sm:grid sm:grid-cols-[170px_1fr] gap-2">
              <dt>
                <FlowStatusBadge status={status} t={t} />
              </dt>
              <dd>
                {t.statusHelp[status]}
                {status === 'ai' ? ` (${t.legend.unusedHere})` : ''}
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="space-y-4">
        <section>
          <h3 className="font-semibold mb-2">{t.legend.provenance}</h3>
          <ul className="space-y-1 list-disc pl-4">
            {PROVENANCES.map((category) => (
              <li key={category}>
                {t.provenance[category]}
                {category === 'ai-proposal' ? ` (${t.legend.unusedHere})` : ''}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3 className="font-semibold mb-2">{t.legend.relations}</h3>
          <ul className="space-y-1">
            {(['lean-direct', 'unavailable'] as const).map((category) => (
              <li key={category} className="flex items-center gap-2">
                <svg width="36" height="8" aria-hidden="true" className="shrink-0">
                  <line
                    x1="0"
                    y1="4"
                    x2="36"
                    y2="4"
                    strokeWidth="2"
                    className="stroke-slate-500 dark:stroke-slate-400"
                    strokeDasharray={category === 'unavailable' ? '6 5' : undefined}
                  />
                </svg>
                {category === 'unavailable'
                  ? t.provenance.unavailable
                  : `${t.provenance['lean-direct']} / ${t.provenance['lean-computed']}`}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  </details>
);

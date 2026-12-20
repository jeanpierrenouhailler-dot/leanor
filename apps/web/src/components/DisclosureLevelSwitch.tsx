import React from 'react';
import type { TranslationDictionary } from '@lvl/i18n';
import type { DisclosureLevel } from '@lvl/visualizations';
import { DISCLOSURE_LEVELS } from '../useDisclosureLevel';

export interface DisclosureLevelSwitchProps {
  level: DisclosureLevel;
  onChange: (level: DisclosureLevel) => void;
  t: TranslationDictionary;
}

export const DisclosureLevelSwitch: React.FC<DisclosureLevelSwitchProps> = ({
  level: current,
  onChange,
  t,
}) => (
  <div
    role="group"
    aria-label={t.proof.disclosureLabel}
    className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
  >
    {DISCLOSURE_LEVELS.map((level) => (
      <button
        key={level}
        type="button"
        aria-pressed={current === level}
        onClick={() => onChange(level)}
        className={`px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
          current === level
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
        }`}
      >
        {t.proof.disclosureLevels[level]}
      </button>
    ))}
  </div>
);

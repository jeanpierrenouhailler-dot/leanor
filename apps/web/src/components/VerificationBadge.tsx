import React from 'react';
import type { TranslationDictionary } from '@lvl/i18n';
import type { VerificationResult } from '@lvl/proof-model';
import { InfoTip, StatusLabel } from '@lvl/ui';

export interface VerificationBadgeProps {
  verification: VerificationResult;
  /** Opens the verification detail (bottom tab of the workbench). */
  onClick: () => void;
  t: TranslationDictionary;
}

const toneForStatus = (status: VerificationResult['status']) =>
  status === 'verified_by_lean'
    ? 'success'
    : status === 'failed_in_lean'
      ? 'error'
      : status === 'checking'
        ? 'pending'
        : 'warning';

/**
 * Compact green/red verification verdict duplicated next to the editor:
 * the user sees at a glance whether the sync passed, and can click to
 * open the detailed result panel at the bottom of the workbench.
 */
export const VerificationBadge: React.FC<VerificationBadgeProps> = ({
  verification,
  onClick,
  t,
}) => (
  <span className="inline-flex items-center gap-1">
    <button
      type="button"
      onClick={onClick}
      title={t.tooltips.edVerifBadge}
      aria-label={t.tooltips.edVerifBadge}
      data-tour="verification-badge"
      className="rounded-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
    >
      <StatusLabel
        tone={toneForStatus(verification.status)}
        label={t.verification[verification.status]}
      />
    </button>
    <InfoTip text={t.tooltips.edVerifBadge} side="bottom" />
  </span>
);

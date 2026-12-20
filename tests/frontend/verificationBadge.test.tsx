// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VerificationBadge } from '../../apps/web/src/components/VerificationBadge';
import { deriveVerificationResultFromDiagnostics, type Diagnostic } from '@lvl/proof-model';
import { getDictionary } from '@lvl/i18n';

const t = getDictionary('fr');

const verified = deriveVerificationResultFromDiagnostics({
  documentUri: 'file:///demo/Basic.lean',
  documentVersion: 2,
  diagnostics: [] as Diagnostic[],
  leanConnected: true,
  hasReceivedLspDiagnostics: true,
  elaboration: 'complete',
});
const failed = deriveVerificationResultFromDiagnostics({
  documentUri: 'file:///demo/Basic.lean',
  documentVersion: 3,
  diagnostics: [
    {
      id: 'diag-1',
      documentUri: 'file:///demo/Basic.lean',
      documentVersion: 3,
      range: { start: { line: 4, character: 0 }, end: { line: 4, character: 5 } },
      severity: 'error',
      message: 'unknown identifier',
      source: 'lean-4',
      origin: 'lean-lsp',
    } as unknown as Diagnostic,
  ],
  leanConnected: true,
  hasReceivedLspDiagnostics: true,
});

describe('VerificationBadge', () => {
  afterEach(cleanup);

  it('shows the green verdict next to the editor when Lean verified the document', () => {
    render(<VerificationBadge verification={verified} onClick={vi.fn()} t={t} />);
    // The badge button (the InfoTip trigger shares the same accessible name).
    const badge = screen.getAllByRole('button', { name: t.tooltips.edVerifBadge })[0]!;
    expect(badge).toHaveAttribute('data-tour', 'verification-badge');
    expect(screen.getByText(t.verification.verified_by_lean)).toBeInTheDocument();
  });

  it('shows the red verdict and opens the detail panel on click', () => {
    const onClick = vi.fn();
    render(<VerificationBadge verification={failed} onClick={onClick} t={t} />);
    expect(screen.getByText(t.verification.failed_in_lean)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: t.tooltips.edVerifBadge })[0]!);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDictionary } from '@lvl/i18n';
import {
  createAiSuggestionExplanation,
  deriveVerificationResultFromDiagnostics,
  type Explanation,
} from '@lvl/proof-model';
import { extractAiProofContext } from '../../apps/web/src/aiContext';
import { AiAssistantCard } from '../../apps/web/src/components/AiAssistantCard';
import { SettingsModal } from '../../apps/web/src/components/SettingsModal';
import type { AiStatusResponse } from '../../apps/web/src/bridgeClient';

const t = getDictionary('fr');

const explanation: Explanation = createAiSuggestionExplanation({
  id: 'ai-1',
  targetId: 'snap-1',
  language: 'fr',
  title: 'and_intro_demo',
  body: 'Le constructeur sépare le but en deux sous-buts.',
});

describe('AI assistant UI (OpenRouter free models)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('disables explanation and shows an honest notice when not configured', () => {
    render(
      <AiAssistantCard
        explanation={null}
        isBusy={false}
        error={null}
        configured={false}
        onExplain={() => {}}
        t={t}
      />,
    );
    const button = screen.getByRole('button', { name: t.ai.explainButton });
    expect(button).toBeDisabled();
    expect(screen.getByText(t.ai.notConfigured)).toBeInTheDocument();
    expect(screen.getByText(t.ai.empty)).toBeInTheDocument();
  });

  it('always displays the non-formal disclaimer next to AI output', () => {
    const onExplain = vi.fn();
    render(
      <AiAssistantCard
        explanation={explanation}
        isBusy={false}
        error={null}
        configured
        onExplain={onExplain}
        t={t}
      />,
    );
    const button = screen.getByRole('button', { name: t.ai.explainButton });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(onExplain).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Le constructeur sépare/)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(t.ai.disclaimerTitle))).toBeInTheDocument();
    expect(screen.getByText(t.ai.disclaimerBody)).toBeInTheDocument();
  });

  it('shows the error state on AI failure', () => {
    render(
      <AiAssistantCard
        explanation={null}
        isBusy={false}
        error="AI_RATE_LIMITED"
        configured
        onExplain={() => {}}
        t={t}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(t.ai.errorPrefix);
  });

  it('renders the settings AI section and saves key + free model', async () => {
    const aiStatus: AiStatusResponse = {
      configured: false,
      model: null,
      models: [
        { id: 'deepseek/deepseek-chat-v3-0324:free', name: 'DeepSeek V3 (free)' },
        { id: 'mistralai/mistral-small-3.2-24b-instruct:free', name: 'Mistral Small (free)' },
      ],
    };
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <SettingsModal
        open
        onClose={() => {}}
        locale="fr"
        onChangeLocale={() => {}}
        theme="light"
        onChangeTheme={() => {}}
        guidedWorkflowVisible={false}
        onChangeGuidedWorkflowVisible={() => {}}
        bridgeEndpoint="/api/bridge"
        aiStatus={aiStatus}
        onSaveAiConfig={onSave}
        t={t}
      />,
    );

    expect(screen.getByText(t.settings.aiSectionTitle)).toBeInTheDocument();
    expect(screen.getByTestId('ai-config-status')).toHaveTextContent(t.settings.aiNotConfigured);

    fireEvent.change(screen.getByLabelText(t.settings.aiKeyLabel), {
      target: { value: 'sk-or-test-1234567890' },
    });
    fireEvent.change(screen.getByLabelText(t.settings.aiModelLabel), {
      target: { value: 'deepseek/deepseek-chat-v3-0324:free' },
    });
    fireEvent.click(screen.getByRole('button', { name: t.settings.aiSave }));

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        'sk-or-test-1234567890',
        'deepseek/deepseek-chat-v3-0324:free',
      ),
    );
    expect(screen.getByText(t.settings.aiSaved)).toBeInTheDocument();
  });

  it('displays the selected AI model and transmitted-fields notice, and closes SettingsModal on Escape', () => {
    render(
      <AiAssistantCard
        explanation={null}
        isBusy={false}
        error={null}
        configured
        modelName="deepseek/deepseek-chat-v3-0324:free"
        onExplain={() => {}}
        t={t}
      />,
    );
    expect(screen.getByText(/deepseek\/deepseek-chat-v3-0324:free/)).toBeInTheDocument();
    expect(screen.getByText(t.ai.transmittedFieldsValue)).toBeInTheDocument();

    const onClose = vi.fn();
    render(
      <SettingsModal
        open
        onClose={onClose}
        locale="fr"
        onChangeLocale={() => {}}
        theme="light"
        onChangeTheme={() => {}}
        guidedWorkflowVisible={false}
        onChangeGuidedWorkflowVisible={() => {}}
        bridgeEndpoint="/api/bridge"
        aiStatus={null}
        onSaveAiConfig={async () => {}}
        t={t}
      />,
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('supports collapsing/expanding details and auto-opens when Explain is clicked', () => {
    const onExplain = vi.fn();
    render(
      <AiAssistantCard
        explanation={null}
        isBusy={false}
        error={null}
        configured
        modelName="nvidia/nemotron:free"
        defaultOpen={false}
        onExplain={onExplain}
        t={t}
      />,
    );

    const toggle = screen.getByRole('button', {
      name: (name) => name.includes(t.ai.panelTitle),
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(t.ai.empty)).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(t.ai.empty)).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(screen.getByRole('button', { name: t.ai.explainButton }));
    expect(onExplain).toHaveBeenCalledTimes(1);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('extracts focal Mathlib example and #check diagnostics instead of import boilerplate when cursor is on line 1', () => {
    const editorContent = [
      'import Mathlib',
      'import Mathlib.Tactic',
      '',
      'namespace MathlibDemo',
      '',
      'end MathlibDemo',
      '',
      '-- Mathlib : mul_assoc',
      '#check @mul_assoc',
      'example : (2 : ℕ) * 3 * 4 = 2 * (3 * 4) := mul_assoc 2 3 4',
    ].join('\n');

    const ctx = extractAiProofContext({
      language: 'fr',
      editorContent,
      cursorLine: 0,
      proofSnapshot: {
        id: 'snap-0',
        documentUri: 'file:///MathlibDemo.lean',
        documentVersion: 2,
        position: { line: 0, character: 0 },
        availability: 'available',
        goals: [],
        termGoalText: null,
        rawPlainGoal: null,
        errorMessage: null,
        origin: 'lean-lsp',
        capturedAt: new Date().toISOString(),
      },
      declarations: [],
      selectedDeclarationId: null,
      diagnostics: [
        {
          id: 'diag-1',
          documentUri: 'file:///MathlibDemo.lean',
          documentVersion: 2,
          range: { start: { line: 8, character: 0 }, end: { line: 8, character: 17 } },
          severity: 'information',
          source: 'Lean 4',
          code: null,
          message:
            '@mul_assoc : ∀ {G : Type u_1} [inst : Semigroup G] (a b c : G), a * b * c = a * (b * c)',
          origin: 'lean-lsp',
          receivedAt: new Date().toISOString(),
        },
      ],
      verification: deriveVerificationResultFromDiagnostics({
        documentUri: 'file:///MathlibDemo.lean',
        documentVersion: 2,
        diagnostics: [
          {
            id: 'diag-1',
            documentUri: 'file:///MathlibDemo.lean',
            documentVersion: 2,
            range: { start: { line: 8, character: 0 }, end: { line: 8, character: 17 } },
            severity: 'information',
            source: 'Lean 4',
            code: null,
            message:
              '@mul_assoc : ∀ {G : Type u_1} [inst : Semigroup G] (a b c : G), a * b * c = a * (b * c)',
            origin: 'lean-lsp',
            receivedAt: new Date().toISOString(),
          },
        ],
        leanConnected: true,
        hasReceivedLspDiagnostics: true,
        elaboration: 'complete',
      }),
    });

    expect(ctx.theoremName).toBe('mul_assoc');
    expect(ctx.tacticSource).toBe('example : (2 : ℕ) * 3 * 4 = 2 * (3 * 4) := mul_assoc 2 3 4');
    expect(ctx.codeSnippet).toContain('#check @mul_assoc');
    expect(ctx.codeSnippet).toContain('mul_assoc 2 3 4');
    expect(ctx.codeSnippet).not.toContain('import Mathlib');
    expect(ctx.diagnostics?.[0]).toContain('@mul_assoc :');
    expect(ctx.verificationStatus).toContain('verified_by_lean');
  });
});

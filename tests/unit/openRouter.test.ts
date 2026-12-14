import { describe, expect, it } from 'vitest';
import { createAiSuggestionExplanation } from '@lvl/proof-model';
import {
  buildAiExplanationMessages,
  extractChatCompletionContent,
  filterFreeModels,
  isOpenRouterFreeModelId,
} from '@lvl/lean-bridge';

describe('OpenRouter free-model AI assistant (bridge)', () => {
  it('accepts only OpenRouter :free model ids', () => {
    expect(isOpenRouterFreeModelId('mistralai/mistral-small-3.2-24b-instruct:free')).toBe(true);
    expect(isOpenRouterFreeModelId('deepseek/deepseek-chat-v3-0324:free')).toBe(true);
    expect(isOpenRouterFreeModelId('openai/gpt-4o')).toBe(false);
    expect(isOpenRouterFreeModelId('anthropic/claude-3:paid')).toBe(false);
    expect(isOpenRouterFreeModelId('no-vendor:free')).toBe(false);
    expect(isOpenRouterFreeModelId('vendor/name:free; DROP TABLE')).toBe(false);
  });

  it('filters the /models payload down to truly free models (zero pricing)', () => {
    const payload = {
      data: [
        {
          id: 'openai/gpt-4o',
          name: 'GPT-4o',
          pricing: { prompt: '0.0000025', completion: '0.00001' },
        },
        {
          id: 'deepseek/deepseek-chat-v3-0324:free',
          name: 'DeepSeek V3 (free)',
          pricing: { prompt: '0', completion: '0' },
        },
        {
          id: 'mistralai/mistral-small-3.2-24b-instruct:free',
          name: 'Mistral Small (free)',
          pricing: { prompt: '0', completion: '0' },
        },
        {
          // Free pricing but not a :free id: excluded by the allowlist pattern
          id: 'vendor/experimental',
          pricing: { prompt: '0', completion: '0' },
        },
        { id: 'broken-entry' },
      ],
    };
    const models = filterFreeModels(payload);
    expect(models.map((m) => m.id)).toEqual([
      'deepseek/deepseek-chat-v3-0324:free',
      'mistralai/mistral-small-3.2-24b-instruct:free',
    ]);
    expect(filterFreeModels(null)).toEqual([]);
    expect(filterFreeModels({ data: 'nope' })).toEqual([]);
  });

  it('extracts the assistant content from a chat completion response', () => {
    expect(
      extractChatCompletionContent({
        choices: [{ message: { role: 'assistant', content: '  Explanation body.  ' } }],
      }),
    ).toBe('Explanation body.');
    expect(extractChatCompletionContent({ choices: [] })).toBeNull();
    expect(extractChatCompletionContent({ choices: [{ message: { content: '' } }] })).toBeNull();
    expect(extractChatCompletionContent(null)).toBeNull();
  });

  it('builds bilingual explanation messages that never claim formal authority', () => {
    for (const language of ['fr', 'en'] as const) {
      const messages = buildAiExplanationMessages({
        language,
        theoremName: 'and_intro_demo',
        tacticSource: 'constructor',
        goalText: 'P ∧ Q',
        hypotheses: ['hP : P', 'hQ : Q'],
        question: 'Pourquoi deux buts ?',
      });
      expect(messages).toHaveLength(2);
      expect(messages[0]?.role).toBe('system');
      expect(messages[0]?.content).toContain('NEVER claim to verify or confirm');
      expect(messages[0]?.content).toContain(language === 'fr' ? 'français' : 'English');
      expect(messages[1]?.content).toContain('Theorem: and_intro_demo');
      expect(messages[1]?.content).toContain('Goal reported by Lean 4: P ∧ Q');
      expect(messages[1]?.content).toContain('hP : P');
      expect(messages[1]?.content).toContain('Pourquoi deux buts ?');
    }
  });

  it('wraps AI output as an ai-proposal explanation that is never a formal proof', () => {
    const explanation = createAiSuggestionExplanation({
      id: 'ai-explanation-1',
      targetId: 'snap-1',
      language: 'fr',
      title: 'and_intro_demo',
      body: 'Le constructeur sépare le but…',
    });
    expect(explanation.kind).toBe('ai-suggestion');
    expect(explanation.origin).toBe('ai-proposal');
    expect(explanation.isFormalProof).toBe(false);
    expect(explanation.confidence).toBe('unverified');
  });
});

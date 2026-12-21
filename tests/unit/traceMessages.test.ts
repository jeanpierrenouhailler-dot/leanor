import { describe, expect, it, vi } from 'vitest';
import { writeTraces } from '../../services/lean-bridge/src/traceMessages';

const none = vi.fn(async () => []);
const trace = (cls: string, msg: string, children: unknown = { strict: [] }) => ({
  tag: [
    { trace: { indent: 0, cls, msg: { text: msg }, collapsed: false, children } },
    { text: '' },
  ],
});

describe('text of the traces of Lean', () => {
  it('writes nested and folded traces in their place', async () => {
    const lazy = { lazy: { p: '7' } };
    const read = vi.fn(async () => [trace('B', 'child\nsecond line'), trace('C', 'other')]);
    const message = { append: [{ text: 'before ' }, trace('A', 'top', lazy), { text: ' after' }] };
    expect(await writeTraces('before (trace) after', message, read)).toBe(
      'before [A] top\n  [B] child\n    second line\n  [C] other after',
    );
    expect(read).toHaveBeenCalledExactlyOnceWith({ p: '7' });
  });

  it('opens the groups made for editors', async () => {
    const group = trace('A', '2 more entries...', { strict: [trace('B', 'x'), trace('B', 'y')] });
    const message = trace('A', 'top', { strict: [group] });
    expect(await writeTraces('(trace)', message, none)).toBe('[A] top\n  [B] x\n  [B] y');
  });

  it('changes nothing when both messages do not match', async () => {
    expect(await writeTraces('(trace)', { text: 'the word (trace)' }, none)).toBeNull();
    expect(await writeTraces('(trace) (trace)', trace('A', 'x'), none)).toBeNull();
  });

  it('stops on an endless trace', async () => {
    const endless = async () => [trace('A', 'again', { lazy: {} })];
    const text = await writeTraces('(trace)', trace('A', 'x', { lazy: {} }), endless);
    expect(text).toContain('…');
  });
});

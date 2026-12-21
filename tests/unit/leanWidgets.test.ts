import { describe, expect, it } from 'vitest';
import { readLeanWidgets } from '@lvl/lean-bridge';

const el = (tag: string, attributes: unknown[] = [], children: unknown[] = []) => ({
  element: [tag, attributes, children],
});
const panel = (html: unknown, id = 'ProofWidgets.HtmlDisplayPanel') =>
  readLeanWidgets({ widgets: [{ id, javascriptHash: '1', props: { html } }] }, [])[0]!;

describe('widgets of Lean, without their JavaScript', () => {
  it('keeps a drawing with the attribute names of React', () => {
    const view = panel(
      el(
        'svg',
        [
          ['width', '50'],
          ['xmlns', 'http://www.w3.org/2000/svg'],
        ],
        [
          el('circle', [
            ['cx', 25],
            ['stroke-width', '2'],
            ['fill', 'blue'],
            ['style', { 'font-size': '12px' }],
          ]),
        ],
      ),
    );
    expect(view.omissions).toEqual([]);
    expect(view.content).toEqual({
      kind: 'element',
      tag: 'svg',
      attributes: { width: '50' },
      style: {},
      children: [
        {
          kind: 'element',
          tag: 'circle',
          attributes: { cx: '25', strokeWidth: '2', fill: 'blue' },
          style: { fontSize: '12px' },
          children: [],
        },
      ],
    });
  });

  it.each([
    [el('script', [], [{ text: 'alert(1)' }]), 'unknown-content', 'alert'],
    [el('iframe', [['src', 'https://x.test']]), 'unknown-content', 'x.test'],
    [el('style', [], [{ text: 'body{}' }]), 'unknown-content', 'body'],
    [el('foreignObject', [], [el('b')]), 'unknown-content', 'foreignObject'],
    [el('constructor'), 'unknown-content', 'constructor'],
    [el('img', [['src', 'https://x.test/a.png']]), 'external-resource', 'x.test'],
    [el('div', [['onclick', 'alert(1)']]), 'interaction', 'alert'],
    [el('div', [['dangerouslySetInnerHTML', { __html: '<b>' }]]), 'unknown-content', '__html'],
    [el('a', [['href', 'javascript:alert(1)']], [{ text: 'x' }]), 'interaction', 'javascript'],
    [el('rect', [['fill', 'url(https://x.test/#a)']]), 'unknown-content', 'x.test'],
    [el('div', [['style', { background: 'URL (https://x.test)' }]]), 'unknown-content', 'x.test'],
    [el('div', [['style', { background: '\\75rl(https://x.test)' }]]), 'unknown-content', 'x.test'],
    [el('div', [['style', { position: 'fixed' }]]), 'unknown-content', 'fixed'],
    [{ surprise: 1 }, 'unknown-content', 'surprise'],
  ])('leaves out and reports what could act or load: %j', (html, omission, forbidden) => {
    const view = panel(html);
    expect(view.omissions).toContain(omission);
    expect(JSON.stringify(view.content)).not.toContain(forbidden);
  });

  it('shows the data of known components and names the others', () => {
    const view = panel(
      el(
        'div',
        [],
        [
          { component: ['1', 'default', { contents: '**bold**' }, []] },
          { component: ['2', 'default', { fmt: { text: 'a + b' } }, []] },
          { component: ['3', 'default', { graph: 1 }, [{ text: 'inside' }]] },
        ],
      ),
    );
    expect(view.content).toMatchObject({
      children: [
        { kind: 'markdown', text: '**bold**' },
        { kind: 'code', text: 'a + b' },
        { kind: 'component', children: [{ kind: 'text', text: 'inside' }] },
      ],
    });
    expect(view.omissions).toEqual(['component']);
  });

  it('never draws a widget that is only JavaScript', () => {
    const view = panel(el('b'), 'Other.Widget');
    expect(view).toMatchObject({ name: 'Other.Widget', content: null, omissions: ['component'] });
  });

  it('finds the widgets of messages, with the text Lean gives in their place', () => {
    const range = { start: { line: 3, character: 0 }, end: { line: 3, character: 5 } };
    const widget = {
      alt: { tag: [{ expr: { text: '<#html command>' } }, { text: '' }] },
      wi: { id: 'ProofWidgets.HtmlDisplay', javascriptHash: '1', props: { html: { text: 'hi' } } },
    };
    const message = { append: [{ text: 'see ' }, { tag: [{ widget }, { text: '' }] }] };
    expect(readLeanWidgets(null, [{ range, message }, { message: { text: 'plain' } }])).toEqual([
      {
        name: 'ProofWidgets.HtmlDisplay',
        source: 'message',
        range,
        content: { kind: 'text', text: 'hi' },
        alternative: '<#html command>',
        omissions: [],
      },
    ]);
  });

  it('bounds the depth, the size and the number of widgets', () => {
    let deep: unknown = { text: 'end' };
    for (let i = 0; i < 100; i += 1) {
      deep = el('div', [], [deep]);
    }
    expect(panel(deep).omissions).toContain('too-large');
    expect(panel(el('p', [], Array(5000).fill({ text: 'x' }))).omissions).toContain('too-large');
    expect(panel({ text: 'x'.repeat(500_000) }).omissions).toContain('too-large');
    const many = Array(50).fill({ id: 'A', props: {} });
    expect(readLeanWidgets({ widgets: many }, [])).toHaveLength(20);
  });

  it('accepts any malformed answer', () => {
    for (const answer of [null, 1, 'x', [], {}, { widgets: [null, 1, {}] }]) {
      expect(() => readLeanWidgets(answer, answer)).not.toThrow();
    }
  });
});

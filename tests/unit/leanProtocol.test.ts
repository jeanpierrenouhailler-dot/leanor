import { describe, expect, it } from 'vitest';
import {
  encodeLspMessage,
  extractPlainTextFromTaggedText,
  extractTaggedTextTree,
  LspMessageParser,
} from '@lvl/lean-protocol';
import { inspectLeanProject, sanitizeLogMessage } from '@lvl/lean-bridge';
import path from 'node:path';

describe('@lvl/lean-protocol framing & serialization', () => {
  it('encodes and incrementally decodes multi-byte UTF-8 LSP messages across split chunks', () => {
    const msg1 = {
      jsonrpc: '2.0' as const,
      id: 1,
      method: '$/lean/plainGoal',
      params: { text: 'P → Q → P ⊢ ℕ' },
    };
    const msg2 = {
      jsonrpc: '2.0' as const,
      method: 'textDocument/publishDiagnostics',
      params: { uri: 'file:///test.lean', diagnostics: [] },
    };

    const combined = Buffer.concat([encodeLspMessage(msg1), encodeLspMessage(msg2)]);
    const parser = new LspMessageParser();

    // Split inside header and multi-byte UTF-8 payload
    const firstSlice = combined.subarray(0, 20);
    const secondSlice = combined.subarray(20, 65);
    const thirdSlice = combined.subarray(65);

    expect(parser.push(firstSlice)).toEqual([]);
    const afterSecond = parser.push(secondSlice);
    const afterThird = parser.push(thirdSlice);

    const all = [...afterSecond, ...afterThird];
    expect(all).toHaveLength(2);
    expect(all[0]).toEqual(msg1);
    expect(all[1]).toEqual(msg2);
  });

  it('rejects malformed headers missing Content-Length', () => {
    const parser = new LspMessageParser();
    expect(() => parser.push(Buffer.from('X-Custom: 12\r\n\r\n{}'))).toThrow(/Content-Length/);
  });

  it('extracts plain text and structured TaggedTextNode trees recursively from Lean CodeWithInfos', () => {
    const tagged = {
      append: [
        { text: '∀ ' },
        {
          tag: [
            { diffStatus: 'wasInserted', subexprPos: '/0/1', info: { p: 42 } },
            { append: [{ text: 'n : ' }, { text: 'Nat' }] },
          ],
        },
        { text: ', n + 0 = n' },
      ],
    };
    expect(extractPlainTextFromTaggedText(tagged)).toBe('∀ n : Nat, n + 0 = n');

    const tree = extractTaggedTextTree(tagged);
    expect(tree.kind).toBe('append');
    const tagNode = tree.children?.[1];
    expect(tagNode?.kind).toBe('tag');
    expect(tagNode?.diffStatus).toBe('wasInserted');
    expect(tagNode?.subexprPos).toBe('/0/1');
    expect(tagNode?.rpcInfo).toEqual({ p: 42 });
  });

  it('inspects the isolated Phase 0 demo project without modifying files', () => {
    const demoPath = path.resolve(process.cwd(), 'lean/examples/phase0-demo');
    const allowedRoots = [path.resolve(process.cwd(), 'lean/examples')];
    const project = inspectLeanProject(demoPath, allowedRoots, true);

    expect(project.name).toBe('phase0-demo');
    expect(project.isIsolatedDemo).toBe(true);
    expect(project.leanToolchain).toBe('leanprover/lean4:v4.14.0');
    expect(project.hasMathlib).toBe(false);
    expect(project.files.some((f) => f.relativePath === 'Phase0Demo/Basic.lean')).toBe(true);
    expect(project.files.some((f) => f.relativePath === 'Phase0Demo/ControlledErrors.lean')).toBe(
      true,
    );
  });

  it('redacts sensitive Bearer tokens in log messages', () => {
    const clean = sanitizeLogMessage('Auth header Bearer abcdef1234567890abcdef1234567890 failed');
    expect(clean).not.toContain('abcdef1234567890');
    expect(clean).toContain('Bearer [REDACTED]');
  });
});

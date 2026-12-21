import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { detectLeanEnvironment, LocalLeanBridgeService } from '@lvl/lean-bridge';

const DEMO = path.resolve(process.cwd(), 'lean/examples/phase0-demo');
const env = await detectLeanEnvironment(4000);
const FILE = 'Phase0Demo/Widgets.lean';

/**
 * The library is not a dependency of the demo project: a widget with the name and
 * the data of `HtmlDisplayPanel` goes through the same calls of the real server.
 */
const SOURCE = `import Lean
open Lean

namespace ProofWidgets
@[widget_module]
def HtmlDisplayPanel : Widget.Module where
  javascript := "throw new Error('never run')"
end ProofWidgets

@[widget_module]
def other : Widget.Module where
  javascript := "export default () => null"

#widget ProofWidgets.HtmlDisplayPanel with json% { html: { element: ["svg", [["width", "9"], ["onload", "x()"]], []] } }
#widget other
theorem plain : True := trivial
`;
/** Traces of several shapes, with an element that an editor would fold or group. */
const TRACES = `set_option trace.Meta.synthInstance true in
example : Inhabited (Nat × Nat) := inferInstance
set_option trace.Elab.definition true in
def traced : Nat := 1
set_option trace.Meta.isDefEq true in
set_option maxTraceChildren 2 in
example (f : Nat → Nat) : f (1 + 2) = f 3 := by exact rfl
example : 1 + 1 = 3 := by decide
`;
const lineOf = (text: string) => SOURCE.split('\n').findIndex((line) => line.startsWith(text));

describe.skipIf(!env.lean.installed)(
  'Lean widgets with the real Lean 4 server (requires installed lean binary)',
  () => {
    let root: string;
    let service: LocalLeanBridgeService;
    let sessionId: string;

    beforeAll(async () => {
      root = fs.mkdtempSync(path.join(os.tmpdir(), 'lvl-widgets-'));
      const project = path.join(root, 'phase0-demo');
      fs.cpSync(DEMO, project, {
        recursive: true,
        filter: (source) => path.basename(source) !== '.lake',
      });
      fs.writeFileSync(path.join(project, FILE), SOURCE);
      service = new LocalLeanBridgeService({
        config: {
          host: '127.0.0.1',
          port: 0,
          allowedRoots: [root],
          allowedOrigins: [],
          maxConcurrentSessions: 2,
          commandTimeoutMs: 5000,
          lspRequestTimeoutMs: 40000,
          tokenTtlMs: 60000,
        },
        demoProjectPath: project,
      });
      sessionId = (await service.startSession(project)).id;
      await service.openDocument(sessionId, FILE);
    }, 90_000);

    afterAll(async () => {
      await service?.shutdownAll();
      fs.rmSync(root, { recursive: true, force: true });
    });

    /** Asks the way the interface does: again until Lean has finished. */
    const widgetsAt = async (line: number, version = 1) => {
      for (;;) {
        try {
          const position = { line, character: 0 };
          return (await service.getLeanWidgets(sessionId, FILE, version, position)).widgets;
        } catch (err) {
          if ((err as { code?: string }).code !== 'ELABORATION_PENDING') {
            throw err;
          }
        }
      }
    };

    it('reads the data of a widget, and leaves its actions out', async () => {
      const line = lineOf('#widget ProofWidgets');
      expect(await widgetsAt(line)).toMatchObject([
        {
          name: 'ProofWidgets.HtmlDisplayPanel',
          source: 'panel',
          range: { start: { line } },
          content: { kind: 'element', tag: 'svg', attributes: { width: '9' } },
          omissions: ['interaction'],
        },
      ]);
    }, 60_000);

    it('names a widget that only exists as JavaScript, and shows none elsewhere', async () => {
      expect(await widgetsAt(lineOf('#widget other'))).toMatchObject([
        { name: 'other', content: null },
      ]);
      expect(await widgetsAt(lineOf('theorem plain'))).toEqual([]);
    }, 60_000);

    it('refuses to answer for another version of the document', async () => {
      await expect(widgetsAt(0, 2)).rejects.toMatchObject({ code: 'STALE_DOCUMENT' });
    });

    it('leaves the traces in the diagnostics as Lean prints them', async () => {
      const file = 'Phase0Demo/Traces.lean';
      const project = path.join(root, 'phase0-demo');
      fs.writeFileSync(path.join(project, file), TRACES);
      const messages = (): string[] =>
        service
          .getDiagnostics(sessionId)
          .filter((diagnostic) => diagnostic.documentUri.endsWith(file))
          .map((diagnostic) => diagnostic.message);
      await service.openDocument(sessionId, file);
      // The compiler does not know widgets: its text is the reference.
      const printed = (() => {
        try {
          return execFileSync('lean', ['--json', file], { cwd: project, encoding: 'utf8' });
        } catch (err) {
          return String((err as { stdout: string }).stdout);
        }
      })();
      // Editors get other line breaks: the content is compared, not the layout.
      const plain = (text: string) =>
        text
          .replace(/\?m\.\d+/g, '?m')
          .replace(/\s+/g, ' ')
          .trim();
      const expected = printed
        .split('\n')
        .filter((line) => line.startsWith('{'))
        .map((line) => plain((JSON.parse(line) as { data: string }).data))
        .sort();
      expect(expected.join('\n')).toContain('[Meta.synthInstance]');
      await expect
        .poll(
          () =>
            messages()
              .map(plain)
              .filter((text) => text !== 'Goals accomplished!')
              .sort(),
          {
            timeout: 30_000,
          },
        )
        .toEqual(expected);
    }, 60_000);
  },
);

import { PassThrough } from 'node:stream';
import {
  encodeLspMessage,
  isJsonRpcNotification,
  isJsonRpcRequest,
  LspMessageParser,
} from '@lvl/lean-protocol';
import type { LspTransport } from '../../services/lean-bridge/src/lspClient';

export interface ProtocolFixtureTracker {
  keepAliveCount: number;
  releasedUris: string[];
}

/**
 * In-memory stdio LSP fixture used exclusively to test Content-Length framing,
 * lifecycle transitions, and reconnection mechanics of LeanLspClient.
 * NEVER used to claim formal Lean proof verification.
 */
export function createProtocolTestLspTransport(tracker?: ProtocolFixtureTracker): LspTransport {
  const clientToServer = new PassThrough();
  const serverToClient = new PassThrough();
  const parser = new LspMessageParser();
  const exitListeners: Array<(code: number | null, signal: NodeJS.Signals | null) => void> = [];
  let exited = false;

  const emitExit = (code: number | null, signal: NodeJS.Signals | null) => {
    if (exited) return;
    exited = true;
    for (const cb of exitListeners) {
      cb(code, signal);
    }
  };

  clientToServer.on('data', (chunk: Buffer) => {
    const messages = parser.push(chunk);
    for (const msg of messages) {
      if (isJsonRpcRequest(msg)) {
        if (msg.method === 'initialize') {
          serverToClient.write(
            encodeLspMessage({
              jsonrpc: '2.0',
              id: msg.id,
              result: {
                capabilities: { textDocumentSync: 1, experimental: { leanRpc: true } },
                serverInfo: { name: 'protocol-fixture' },
              },
            }),
          );
        } else if (msg.method === '$/lean/rpc/connect') {
          serverToClient.write(
            encodeLspMessage({
              jsonrpc: '2.0',
              id: msg.id,
              result: { sessionId: 'rpc-session-1' },
            }),
          );
        } else if (msg.method === '$/lean/rpc/call') {
          const params = msg.params as
            | {
                method?: string;
                position?: { line?: number };
                params?: { p?: number };
              }
            | undefined;
          if (params?.method === 'Lean.Widget.InteractiveDiagnostics.infoToInteractive') {
            serverToClient.write(
              encodeLspMessage({
                jsonrpc: '2.0',
                id: msg.id,
                result: {
                  exprExplicit: { text: '@Nat.add n 0' },
                  type: { text: 'Nat' },
                  doc: 'Natural number addition identity fixture.',
                },
              }),
            );
          } else {
            const line = params?.position?.line ?? 0;
            let goals: Array<Record<string, unknown>>;
            if (line === 14) {
              goals = [
                {
                  mvarId: 'mvar-conj-root',
                  hyps: [{ names: ['hP'], type: { text: 'P' } }],
                  type: { text: 'P ∧ Q' },
                },
              ];
            } else if (line === 15) {
              goals = [
                {
                  mvarId: 'mvar-conj-left',
                  userName: 'left',
                  hyps: [{ names: ['hP'], type: { text: 'P' } }],
                  type: { text: 'P' },
                },
                {
                  mvarId: 'mvar-conj-right',
                  userName: 'right',
                  hyps: [{ names: ['hQ'], type: { text: 'Q' } }],
                  type: { text: 'Q' },
                },
              ];
            } else if (line === 16) {
              goals = [
                {
                  mvarId: 'mvar-conj-right',
                  userName: 'right',
                  hyps: [{ names: ['hQ'], type: { text: 'Q' } }],
                  type: { text: 'Q' },
                },
              ];
            } else if (line >= 6) {
              goals = [];
            } else {
              goals = [
                {
                  mvarId: 'mvar-1',
                  hyps: [
                    {
                      names: ['n'],
                      type: {
                        tag: [{ subexprPos: '/0', info: { p: 11 } }, { text: 'Nat' }],
                      },
                    },
                  ],
                  type: {
                    append: [
                      {
                        tag: [
                          { diffStatus: 'wasChanged', subexprPos: '/0', info: { p: 12 } },
                          { text: 'n + 0' },
                        ],
                      },
                      { text: ' = n' },
                    ],
                  },
                },
              ];
            }
            serverToClient.write(
              encodeLspMessage({
                jsonrpc: '2.0',
                id: msg.id,
                result: { goals },
              }),
            );
          }
        } else if (msg.method === 'textDocument/documentSymbol') {
          serverToClient.write(
            encodeLspMessage({
              jsonrpc: '2.0',
              id: msg.id,
              result: [
                {
                  name: 'Phase0Demo',
                  kind: 3,
                  detail: 'namespace',
                  range: { start: { line: 0, character: 0 }, end: { line: 25, character: 14 } },
                  selectionRange: {
                    start: { line: 0, character: 10 },
                    end: { line: 0, character: 20 },
                  },
                  children: [
                    {
                      name: 'implication_demo',
                      kind: 6,
                      detail: 'theorem',
                      range: { start: { line: 8, character: 0 }, end: { line: 12, character: 10 } },
                      selectionRange: {
                        start: { line: 8, character: 8 },
                        end: { line: 8, character: 24 },
                      },
                    },
                  ],
                },
              ],
            }),
          );
        } else if (msg.method === 'textDocument/definition') {
          const params = msg.params as
            | { textDocument?: { uri?: string }; position?: { line?: number; character?: number } }
            | undefined;
          const line = params?.position?.line ?? 0;
          const result =
            line === 17
              ? [
                  {
                    targetUri: 'file:///toolchain/src/lean/Init/Data/Nat/Basic.lean',
                    targetRange: {
                      start: { line: 40, character: 0 },
                      end: { line: 42, character: 20 },
                    },
                    targetSelectionRange: {
                      start: { line: 40, character: 8 },
                      end: { line: 40, character: 20 },
                    },
                  },
                ]
              : [];
          serverToClient.write(
            encodeLspMessage({
              jsonrpc: '2.0',
              id: msg.id,
              result,
            }),
          );
        } else if (msg.method === 'textDocument/hover') {
          const params = msg.params as { position?: { line?: number } } | undefined;
          const isZeroAddLine = params?.position?.line === 17;
          serverToClient.write(
            encodeLspMessage({
              jsonrpc: '2.0',
              id: msg.id,
              result: {
                contents: {
                  kind: 'markdown',
                  value: isZeroAddLine
                    ? '```lean\ntheorem Nat.zero_add (n : Nat) : 0 + n = n\n```'
                    : '```lean\nNat : Type\n```',
                },
              },
            }),
          );
        } else if (msg.method === 'shutdown') {
          serverToClient.write(
            encodeLspMessage({
              jsonrpc: '2.0',
              id: msg.id,
              result: null,
            }),
          );
        }
      } else if (isJsonRpcNotification(msg)) {
        if (msg.method === 'textDocument/didOpen' || msg.method === 'textDocument/didChange') {
          const params = msg.params as {
            textDocument: { uri: string; version: number; text?: string };
            contentChanges?: Array<{ text: string }>;
          };
          const uri = params.textDocument.uri;
          const version = params.textDocument.version;
          const text = params.textDocument.text ?? params.contentChanges?.[0]?.text ?? '';
          const hasIntentionalError =
            text.includes('ControlledErrors') || text.includes('unsolved');
          // Mirror real Lean 4 message order:
          // 1. fileProgress processing=[{kind: 1}]
          // 2. initial empty publishDiagnostics
          // 3. fileProgress processing=[] (done)
          // 4. error publishDiagnostics ~5ms later (if any)
          serverToClient.write(
            encodeLspMessage({
              jsonrpc: '2.0',
              method: '$/lean/fileProgress',
              params: {
                textDocument: {
                  uri,
                  version,
                },
                processing: [
                  {
                    range: { start: { line: 0, character: 0 }, end: { line: 10, character: 0 } },
                    kind: 1,
                  },
                ],
              },
            }),
          );
          serverToClient.write(
            encodeLspMessage({
              jsonrpc: '2.0',
              method: 'textDocument/publishDiagnostics',
              params: {
                uri,
                version,
                diagnostics: [],
              },
            }),
          );
          serverToClient.write(
            encodeLspMessage({
              jsonrpc: '2.0',
              method: '$/lean/fileProgress',
              params: {
                textDocument: { uri, version },
                processing: [],
              },
            }),
          );
          if (hasIntentionalError) {
            setTimeout(() => {
              if (!exited) {
                serverToClient.write(
                  encodeLspMessage({
                    jsonrpc: '2.0',
                    method: 'textDocument/publishDiagnostics',
                    params: {
                      uri,
                      version,
                      diagnostics: [
                        {
                          range: {
                            start: { line: 4, character: 2 },
                            end: { line: 4, character: 8 },
                          },
                          severity: 1,
                          source: 'protocol-fixture',
                          message: 'fixture diagnostic',
                        },
                      ],
                    },
                  }),
                );
              }
            }, 5);
          }
        } else if (msg.method === '$/lean/rpc/keepAlive') {
          if (tracker) {
            tracker.keepAliveCount += 1;
          }
        } else if (msg.method === '$/lean/rpc/release') {
          const params = msg.params as { uri?: string } | undefined;
          if (tracker && params?.uri) {
            tracker.releasedUris.push(params.uri);
          }
        } else if (msg.method === 'exit') {
          emitExit(0, null);
        }
      }
    }
  });

  return {
    stdin: clientToServer,
    stdout: serverToClient,
    pid: 12345,
    kill: (sig) => {
      emitExit(null, sig ?? 'SIGTERM');
      return true;
    },
    onExit: (cb) => {
      exitListeners.push(cb);
    },
  };
}

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id: number | string;
  method: string;
  params?: unknown;
}

export interface JsonRpcNotification {
  jsonrpc: '2.0';
  method: string;
  params?: unknown;
}

export interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: number | string | null;
  result?: unknown;
  error?: JsonRpcError;
}

export type JsonRpcMessage = JsonRpcRequest | JsonRpcNotification | JsonRpcResponse;

export interface LspPosition {
  line: number;
  character: number;
}

export interface LspRange {
  start: LspPosition;
  end: LspPosition;
}

export interface LspDiagnostic {
  range: LspRange;
  severity?: 1 | 2 | 3 | 4;
  code?: number | string;
  source?: string;
  message: string;
}

export interface PublishDiagnosticsParams {
  uri: string;
  version?: number;
  diagnostics: LspDiagnostic[];
}

export interface InitializeParams {
  initializationOptions?: { hasWidgets?: boolean };
  processId: number | null;
  clientInfo?: {
    name: string;
    version?: string;
  };
  rootUri: string | null;
  workspaceFolders?: Array<{
    uri: string;
    name: string;
  }> | null;
  capabilities: {
    textDocument?: {
      synchronization?: {
        dynamicRegistration?: boolean;
        willSave?: boolean;
        didSave?: boolean;
      };
      publishDiagnostics?: {
        versionSupport?: boolean;
      };
      documentSymbol?: {
        hierarchicalDocumentSymbolSupport?: boolean;
      };
      hover?: {
        contentFormat?: string[];
      };
      definition?: {
        dynamicRegistration?: boolean;
        linkSupport?: boolean;
      };
    };
    experimental?: {
      leanRpc?: boolean;
    };
  };
}

export interface InitializeResult {
  capabilities: Record<string, unknown>;
  serverInfo?: {
    name: string;
    version?: string;
  };
}

export interface TextDocumentIdentifier {
  uri: string;
}

export interface VersionedTextDocumentIdentifier extends TextDocumentIdentifier {
  version: number;
}

export interface TextDocumentItem {
  uri: string;
  languageId: 'lean4';
  version: number;
  text: string;
}

export interface DidOpenTextDocumentParams {
  textDocument: TextDocumentItem;
}

export interface DidChangeTextDocumentParams {
  textDocument: VersionedTextDocumentIdentifier;
  contentChanges: Array<{ text: string }>;
}

export interface DidCloseTextDocumentParams {
  textDocument: TextDocumentIdentifier;
}

export interface TextDocumentPositionParams {
  textDocument: TextDocumentIdentifier;
  position: LspPosition;
}

export interface PlainGoalResult {
  goals: string[];
  rendered?: string;
}

export interface PlainTermGoalResult {
  goal: string;
  range: LspRange;
}

export interface LeanRpcConnectParams {
  uri: string;
}

export interface LeanRpcConnectResult {
  sessionId: string;
}

export interface LeanRpcCallParams {
  sessionId: string;
  method: string;
  params: unknown;
  textDocument: TextDocumentIdentifier;
  position: LspPosition;
}

export interface LeanRpcInteractiveHypothesis {
  names: string[];
  type: unknown; // CodeWithInfos tagged text tree in Lean 4
  val?: unknown;
  fvarIds?: string[];
  isInstance?: boolean;
  isRemoved?: boolean;
}

export interface LeanRpcInteractiveGoal {
  hyps: LeanRpcInteractiveHypothesis[];
  type: unknown; // CodeWithInfos tagged text tree in Lean 4
  goalPrefix?: string;
  userName?: string;
  mvarId?: string;
  isInserted?: boolean;
  isRemoved?: boolean;
}

export interface LeanRpcInteractiveGoalsResult {
  goals: LeanRpcInteractiveGoal[];
}

export interface LeanRpcKeepAliveParams {
  uri: string;
  sessionId: string;
}

export interface LeanRpcReleaseParams {
  uri: string;
  sessionId: string;
  refs: Array<{ p: number }>;
}

export interface LeanWidgetInfo {
  id: string;
  javascriptHash: string;
  props: unknown;
  range?: LspRange;
}

export interface LeanWidgetsResult {
  widgets: LeanWidgetInfo[];
}

export interface FileProgressProcessingInfo {
  range: LspRange;
  kind?: 1 | 2;
}

export interface FileProgressParams {
  textDocument: VersionedTextDocumentIdentifier;
  processing: FileProgressProcessingInfo[];
}

export interface LspDocumentSymbol {
  name: string;
  detail?: string;
  kind: number;
  range: LspRange;
  selectionRange: LspRange;
  children?: LspDocumentSymbol[];
}

export interface LspHoverResult {
  contents:
    | string
    | { kind?: string; value: string }
    | Array<string | { language?: string; value: string }>;
  range?: LspRange;
}

export interface InfoToInteractiveParams {
  info: unknown;
}

export interface InfoToInteractiveResult {
  exprExplicit?: unknown;
  type?: unknown;
  doc?: string;
}

export interface LspLocation {
  uri: string;
  range: LspRange;
}

export interface LspLocationLink {
  originSelectionRange?: LspRange;
  targetUri: string;
  targetRange: LspRange;
  targetSelectionRange?: LspRange;
}

export function isJsonRpcResponse(msg: JsonRpcMessage): msg is JsonRpcResponse {
  return 'id' in msg && !('method' in msg);
}

export function isJsonRpcNotification(msg: JsonRpcMessage): msg is JsonRpcNotification {
  return 'method' in msg && !('id' in msg);
}

export function isJsonRpcRequest(msg: JsonRpcMessage): msg is JsonRpcRequest {
  return 'method' in msg && 'id' in msg;
}

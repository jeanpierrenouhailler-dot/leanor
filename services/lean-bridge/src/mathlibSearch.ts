import fs from 'node:fs';
import path from 'node:path';

/**
 * Search over the Mathlib sources already present in the mathlib-demo
 * project (`.lake/packages/mathlib/Mathlib`). Nothing is downloaded and Lean
 * is not run: declarations are read from the source text. A name found here
 * is a lead, not a verified fact — only Lean (`#check`) confirms it exists.
 */

export type MathlibDeclarationKind =
  'theorem' | 'lemma' | 'def' | 'abbrev' | 'structure' | 'class' | 'inductive' | 'instance';

export interface MathlibDeclaration {
  /** Full name deduced from the source (namespaces included). */
  name: string;
  kind: MathlibDeclarationKind;
  /** Path from the Mathlib package root, e.g. `Mathlib/Data/Nat/Prime/Basic.lean`. */
  file: string;
  /** 1-based line of the declaration keyword. */
  line: number;
  /** Signature as written in the source, up to `:=` (whitespace collapsed, shortened). */
  signature: string;
  /** First sentence of the docstring, when there is one. */
  doc: string | null;
}

export type MathlibSearchState = 'unavailable' | 'indexing' | 'ready' | 'error';

export interface MathlibSearchResponse {
  state: MathlibSearchState;
  /** Files read so far / to read, while indexing. */
  progress: { done: number; total: number } | null;
  /** Number of declarations in the index (0 until ready). */
  indexed: number;
  /** Number of declarations matching the query (may exceed `results.length`). */
  total: number;
  results: MathlibDeclaration[];
}

export interface MathlibSourceResponse {
  file: string;
  line: number;
  /** Source lines of the declaration, starting at `line`. */
  lines: string[];
  /** True when the excerpt was cut before the end of the declaration. */
  truncated: boolean;
}

/** One letter of the alphabetical index: its topics and theorems. */
export interface MathlibAlphabetLetter {
  /** `A`–`Z`, or `#` for names that start with another character. */
  letter: string;
  topics: number;
  theorems: number;
}

/**
 * A topic of the index: the namespace that directly contains a theorem
 * (`Prime` for `Nat.Prime.two_le`). `null` groups the theorems that live in
 * no namespace (`mul_comm`), filed under the first letter of their name.
 */
export interface MathlibAlphabetTopic {
  topic: string | null;
  theorems: number;
  /** Full namespaces merged into this topic, e.g. `Nat.Prime`, `Int.Prime`. */
  namespaces: string[];
}

export interface MathlibAlphabetResponse {
  state: MathlibSearchState;
  progress: { done: number; total: number } | null;
  /** Theorems in the index (0 until ready). */
  theorems: number;
  letters: MathlibAlphabetLetter[];
}

export interface MathlibLetterResponse {
  state: MathlibSearchState;
  letter: string;
  topics: MathlibAlphabetTopic[];
}

export interface MathlibTopicResponse {
  state: MathlibSearchState;
  letter: string;
  topic: string | null;
  total: number;
  offset: number;
  results: MathlibDeclaration[];
}

export const MATHLIB_ALPHABET_LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '#'];
export const MATHLIB_TOPIC_MAX_LENGTH = 200;

/** Topic of a theorem: the last namespace component, or null at the root. */
export function topicOf(name: string): string | null {
  const parts = name.split('.');
  return parts.length > 1 ? parts[parts.length - 2] : null;
}

/** Index letter of a topic (or of the name, at the root): `A`–`Z` or `#`. */
export function letterOf(text: string): string {
  const first = text
    .replace(/^[«_]+/, '')
    .normalize('NFD')
    .charAt(0)
    .toUpperCase();
  return /^[A-Z]$/.test(first) ? first : '#';
}

const collator = new Intl.Collator('en', { sensitivity: 'base' });
/** Alphabetical, ignoring case; ties broken by code points so the order is stable. */
const compareText = (a: string, b: string) =>
  collator.compare(a, b) || (a < b ? -1 : a > b ? 1 : 0);

interface AlphabetIndex {
  letters: MathlibAlphabetLetter[];
  topics: Map<string, MathlibAlphabetTopic[]>;
  /** Theorems of each topic, sorted by name; key `letter\u0000topic`. */
  members: Map<string, MathlibDeclaration[]>;
}

const topicKey = (letter: string, topic: string | null) => `${letter}\u0000${topic ?? ''}`;

/**
 * Files every theorem and lemma under a letter and a topic. Exported for the
 * tests. Topics are sorted alphabetically, ignoring case; the root group
 * comes first in its letter.
 */
export function buildAlphabetIndex(declarations: MathlibDeclaration[]): AlphabetIndex {
  const members = new Map<string, MathlibDeclaration[]>();
  const namespaces = new Map<string, Set<string>>();
  for (const decl of declarations) {
    if (decl.kind !== 'theorem' && decl.kind !== 'lemma') continue;
    const topic = topicOf(decl.name);
    const letter = letterOf(topic ?? decl.name);
    const key = topicKey(letter, topic);
    let list = members.get(key);
    if (!list) {
      list = [];
      members.set(key, list);
      namespaces.set(key, new Set());
    }
    list.push(decl);
    if (topic !== null) namespaces.get(key)?.add(decl.name.slice(0, decl.name.lastIndexOf('.')));
  }
  const topics = new Map<string, MathlibAlphabetTopic[]>();
  for (const [key, list] of members) {
    list.sort((a, b) => compareText(a.name, b.name));
    const [letter, topic] = key.split('\u0000');
    const entry: MathlibAlphabetTopic = {
      topic: topic === '' ? null : topic,
      theorems: list.length,
      namespaces: [...(namespaces.get(key) ?? [])].sort(compareText),
    };
    const forLetter = topics.get(letter) ?? [];
    forLetter.push(entry);
    topics.set(letter, forLetter);
  }
  for (const list of topics.values()) {
    list.sort((a, b) =>
      a.topic === null ? -1 : b.topic === null ? 1 : compareText(a.topic, b.topic),
    );
  }
  const letters = MATHLIB_ALPHABET_LETTERS.map((letter) => {
    const list = topics.get(letter) ?? [];
    return {
      letter,
      topics: list.length,
      theorems: list.reduce((n, topic) => n + topic.theorems, 0),
    };
  });
  return { letters, topics, members };
}

export const MATHLIB_SEARCH_MAX_QUERY = 200;
export const MATHLIB_SEARCH_MAX_LIMIT = 100;
const SIGNATURE_MAX = 320;
const DOC_MAX = 200;
const SOURCE_MAX_LINES = 40;
const READ_CONCURRENCY = 16;

const KINDS = new Set<MathlibDeclarationKind>([
  'theorem',
  'lemma',
  'def',
  'abbrev',
  'structure',
  'class',
  'inductive',
  'instance',
]);
const MODIFIERS = new Set([
  'protected',
  'private',
  'nonrec',
  'noncomputable',
  'partial',
  'unsafe',
  'public',
  'meta',
]);
/** Valid relative path of a Mathlib source file (no `..`, no hidden part). */
const MATHLIB_FILE_PATTERN = /^Mathlib(\/[A-Za-z0-9_']+)+\.lean$/;

/**
 * One Lean scope. As in Lean, `namespace A.B` opens two scopes (`A`, then
 * `B`) and `end A.B` closes two; an anonymous `section` is closed by `end`.
 */
interface Scope {
  kind: 'namespace' | 'section';
  /** Namespace component added by this scope (null for a section). */
  part: string | null;
}

/** Removes leading `@[...]` attribute groups (on one line). */
function stripAttributes(text: string): string {
  let rest = text.trimStart();
  while (rest.startsWith('@[')) {
    let depth = 0;
    let end = -1;
    for (let i = 0; i < rest.length; i++) {
      if (rest[i] === '[') depth++;
      else if (rest[i] === ']') {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end < 0) {
      return '';
    }
    rest = rest.slice(end + 1).trimStart();
  }
  return rest;
}

function flatCopy(text: string): string {
  return Buffer.from(text, 'utf8').toString('utf8');
}

function firstSentence(doc: string): string {
  const flat = doc.replace(/\s+/g, ' ').trim();
  const stop = flat.search(/\.(\s|$)/);
  const sentence = stop >= 0 ? flat.slice(0, stop + 1) : flat;
  return sentence.length > DOC_MAX ? `${sentence.slice(0, DOC_MAX - 1)}…` : sentence;
}

/**
 * Extracts the public declarations of one Lean source file. Exported for the
 * tests; the parser is line based and deliberately simple: names it gets wrong
 * are caught by Lean when the user checks them.
 */
export function parseLeanDeclarations(source: string, file: string): MathlibDeclaration[] {
  const lines = source.split('\n');
  const scopes: Scope[] = [];
  const out: MathlibDeclaration[] = [];
  let pendingDoc: string | null = null;
  let inBlockComment = 0;

  const currentNamespace = () => scopes.flatMap((s) => (s.part === null ? [] : [s.part]));

  for (let index = 0; index < lines.length; index++) {
    const raw = lines[index];
    const trimmed = raw.trim();

    // Docstrings `/-- … -/` are kept for the next declaration; other block
    // comments (`/- … -/`, `/-! … -/`) are skipped.
    if (inBlockComment > 0) {
      if (trimmed.includes('-/')) {
        inBlockComment = 0;
      }
      continue;
    }
    if (trimmed.startsWith('/--') && /^\s/.test(raw)) {
      // Docstring of a field or constructor: not a top-level declaration.
      if (!trimmed.slice(3).includes('-/')) {
        inBlockComment = 1;
      }
      continue;
    }
    if (trimmed.startsWith('/--')) {
      let doc = trimmed.slice(3);
      let j = index;
      while (!doc.includes('-/') && j + 1 < lines.length) {
        j++;
        doc += `\n${lines[j]}`;
      }
      pendingDoc = firstSentence(doc.replace(/-\/[\s\S]*$/, ''));
      // A declaration may follow on the same line as the end of the docstring.
      const after = doc.includes('-/') ? doc.slice(doc.indexOf('-/') + 2).trim() : '';
      index = j;
      if (!after) {
        continue;
      }
      lines[index] = after;
      index--;
      continue;
    }
    if (trimmed.startsWith('/-')) {
      if (!trimmed.slice(2).includes('-/')) {
        inBlockComment = 1;
      }
      continue;
    }
    if (trimmed === '' || trimmed.startsWith('--')) {
      continue;
    }

    // Only top-level commands start at column 0 in Mathlib.
    if (/^\s/.test(raw)) {
      continue;
    }

    const words = stripAttributes(trimmed).split(/\s+/);
    let k = 0;
    const modifiers: string[] = [];
    while (k < words.length && MODIFIERS.has(words[k])) {
      modifiers.push(words[k]);
      k++;
    }
    const keyword = words[k];

    if (keyword === 'namespace' && words[k + 1]) {
      for (const part of words[k + 1].split('.')) {
        scopes.push({ kind: 'namespace', part });
      }
      pendingDoc = null;
      continue;
    }
    if (keyword === 'section') {
      const parts = words[k + 1] ? words[k + 1].split('.').length : 1;
      for (let n = 0; n < parts; n++) {
        scopes.push({ kind: 'section', part: null });
      }
      pendingDoc = null;
      continue;
    }
    if (keyword === 'end') {
      const name = words[k + 1];
      const count = name ? name.split('.').length : 1;
      scopes.length = Math.max(0, scopes.length - count);
      pendingDoc = null;
      continue;
    }

    if (!KINDS.has(keyword as MathlibDeclarationKind)) {
      // Attributes alone on their line keep the docstring for the next line.
      if (!trimmed.startsWith('@[')) {
        pendingDoc = null;
      }
      continue;
    }
    const kind = keyword as MathlibDeclarationKind;
    let declName = words[k + 1] ?? '';
    // Anonymous instances (`instance : Foo`) have no name to search for.
    if (
      modifiers.includes('private') ||
      !declName ||
      /^[:({[⦃]/.test(declName) ||
      (declName.startsWith('_') && !declName.startsWith('_root_.'))
    ) {
      pendingDoc = null;
      continue;
    }
    declName = declName.replace(/[:({[⦃].*$/, '');
    if (!declName || declName.includes('«') || declName.endsWith('.')) {
      pendingDoc = null;
      continue;
    }
    const name = declName.startsWith('_root_.')
      ? declName.slice('_root_.'.length)
      : [...currentNamespace(), declName].join('.');

    // Signature: from the keyword to `:=` (or `where`), over a few lines.
    let signature = stripAttributes(trimmed);
    let j = index;
    while (!/:=|\bwhere\b/.test(signature) && j + 1 < lines.length && j - index < 8) {
      j++;
      const nextLine = lines[j].trim();
      // A blank line or a pattern-matching case ends the signature.
      if (nextLine === '' || nextLine.startsWith('|')) {
        break;
      }
      signature += ` ${nextLine}`;
    }
    signature = signature
      .replace(/\s*(:=|\bwhere\b)[\s\S]*$/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (signature.length > SIGNATURE_MAX) {
      signature = `${signature.slice(0, SIGNATURE_MAX - 1)}…`;
    }

    // Copies detach the kept strings from the whole file text, which V8
    // would otherwise retain through sliced strings.
    out.push({
      name: flatCopy(name),
      kind,
      file,
      line: index + 1,
      signature: flatCopy(signature),
      doc: pendingDoc === null ? null : flatCopy(pendingDoc),
    });
    pendingDoc = null;
  }
  return out;
}

function score(decl: MathlibDeclaration, query: string, tokens: string[]): number {
  const name = decl.name.toLowerCase();
  const short = name.slice(name.lastIndexOf('.') + 1);
  if (name === query || short === query) return 0;
  if (short.startsWith(query) || name.startsWith(query)) return 1;
  if (tokens.every((t) => name.includes(t))) return 2;
  return 3;
}

export class MathlibSearchIndex {
  private declarations: MathlibDeclaration[] = [];
  private state: MathlibSearchState = 'unavailable';
  private progress: { done: number; total: number } | null = null;
  private building: Promise<void> | null = null;
  private indexedRoot: string | null = null;
  private alphabetIndex: AlphabetIndex | null = null;

  /** @param projectPath returns the mathlib-demo project path, or null. */
  constructor(
    private readonly projectPath: () => string | null,
    private readonly log: (level: 'info' | 'warn' | 'error', message: string) => void = () =>
      undefined,
  ) {}

  /** Mathlib package root (contains the `Mathlib` folder), or null when absent. */
  packageRoot(): string | null {
    const project = this.projectPath();
    if (!project) {
      return null;
    }
    const root = path.join(project, '.lake', 'packages', 'mathlib');
    try {
      return fs.statSync(path.join(root, 'Mathlib')).isDirectory() ? root : null;
    } catch {
      return null;
    }
  }

  /** Starts building the index in the background if needed. */
  private ensureBuilt(): void {
    const root = this.packageRoot();
    if (!root) {
      this.state = 'unavailable';
      return;
    }
    if (this.indexedRoot === root && (this.state === 'ready' || this.building)) {
      return;
    }
    if (this.building) {
      return;
    }
    this.state = 'indexing';
    this.indexedRoot = root;
    this.building = this.build(root)
      .then((declarations) => {
        this.declarations = declarations;
        this.alphabetIndex = null;
        this.state = 'ready';
        this.log('info', `Mathlib search index ready: ${declarations.length} declarations.`);
      })
      .catch((err: unknown) => {
        this.state = 'error';
        this.indexedRoot = null;
        this.log(
          'error',
          `Mathlib search index failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      })
      .finally(() => {
        this.building = null;
      });
  }

  /** Waits for the current build (tests). */
  async whenReady(): Promise<void> {
    this.ensureBuilt();
    await this.building;
  }

  private async build(root: string): Promise<MathlibDeclaration[]> {
    const files: string[] = [];
    const walk = async (dir: string) => {
      const entries = await fs.promises.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        // Never follow links: the index stays inside the Mathlib package.
        if (entry.isSymbolicLink() || entry.name.startsWith('.')) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) await walk(full);
        else if (entry.isFile() && entry.name.endsWith('.lean')) files.push(full);
      }
    };
    await walk(path.join(root, 'Mathlib'));
    files.sort();
    this.progress = { done: 0, total: files.length };

    const results: MathlibDeclaration[][] = new Array(files.length);
    let next = 0;
    const worker = async () => {
      while (next < files.length) {
        const i = next++;
        const file = files[i];
        const text = await fs.promises.readFile(file, 'utf8');
        const relative = path.relative(root, file).split(path.sep).join('/');
        results[i] = parseLeanDeclarations(text, relative);
        if (this.progress) this.progress.done++;
      }
    };
    await Promise.all(Array.from({ length: READ_CONCURRENCY }, worker));
    return results.flat();
  }

  search(rawQuery: string, limit: number): MathlibSearchResponse {
    this.ensureBuilt();
    const base = {
      state: this.state,
      progress: this.state === 'indexing' ? this.progress : null,
      indexed: this.state === 'ready' ? this.declarations.length : 0,
    };
    const query = rawQuery.trim().toLowerCase();
    if (this.state !== 'ready' || query === '') {
      return { ...base, total: 0, results: [] };
    }
    const tokens = query.split(/\s+/).filter(Boolean);
    const matches: { decl: MathlibDeclaration; rank: number }[] = [];
    for (const decl of this.declarations) {
      const haystack = `${decl.name} ${decl.signature} ${decl.doc ?? ''}`.toLowerCase();
      if (tokens.every((t) => haystack.includes(t))) {
        matches.push({ decl, rank: score(decl, query, tokens) });
      }
    }
    matches.sort(
      (a, b) =>
        a.rank - b.rank ||
        a.decl.name.length - b.decl.name.length ||
        a.decl.name.localeCompare(b.decl.name),
    );
    return {
      ...base,
      total: matches.length,
      results: matches.slice(0, limit).map((m) => m.decl),
    };
  }

  private alphabetBase() {
    this.ensureBuilt();
    if (this.state === 'ready' && !this.alphabetIndex) {
      this.alphabetIndex = buildAlphabetIndex(this.declarations);
    }
    return this.state === 'ready' ? this.alphabetIndex : null;
  }

  /** The letters of the alphabetical index of theorems, with their sizes. */
  alphabet(): MathlibAlphabetResponse {
    const index = this.alphabetBase();
    return {
      state: this.state,
      progress: this.state === 'indexing' ? this.progress : null,
      theorems: index ? index.letters.reduce((n, l) => n + l.theorems, 0) : 0,
      letters: index ? index.letters : [],
    };
  }

  /** The topics of one letter. */
  letter(letter: string): MathlibLetterResponse {
    const index = this.alphabetBase();
    return { state: this.state, letter, topics: index?.topics.get(letter) ?? [] };
  }

  /** A page of the theorems of one topic, sorted by name. */
  topic(letter: string, topic: string | null, offset: number, limit: number): MathlibTopicResponse {
    const index = this.alphabetBase();
    const list = index?.members.get(topicKey(letter, topic)) ?? [];
    return {
      state: this.state,
      letter,
      topic,
      total: list.length,
      offset,
      results: list.slice(offset, offset + limit),
    };
  }

  /** Source lines of a declaration, read from the Mathlib package only. */
  async source(file: string, line: number): Promise<MathlibSourceResponse | null> {
    const root = this.packageRoot();
    if (!root || !MATHLIB_FILE_PATTERN.test(file) || !Number.isInteger(line) || line < 1) {
      return null;
    }
    const full = path.resolve(root, file);
    const mathlibDir = path.resolve(root, 'Mathlib') + path.sep;
    if (!full.startsWith(mathlibDir)) {
      return null;
    }
    let real: string;
    try {
      real = await fs.promises.realpath(full);
    } catch {
      return null;
    }
    if (!real.startsWith((await fs.promises.realpath(path.join(root, 'Mathlib'))) + path.sep)) {
      return null;
    }
    const all = (await fs.promises.readFile(real, 'utf8')).split('\n');
    if (line > all.length) {
      return null;
    }
    const lines: string[] = [all[line - 1]];
    let i = line;
    // The declaration ends at the next top-level line (a new command,
    // docstring or attribute) after at least one body line.
    while (i < all.length && lines.length < SOURCE_MAX_LINES) {
      const next = all[i];
      if (next.trim() !== '' && !/^\s/.test(next)) break;
      lines.push(next);
      i++;
    }
    while (lines.length > 1 && lines[lines.length - 1].trim() === '') lines.pop();
    const truncated =
      lines.length >= SOURCE_MAX_LINES && i < all.length && /^\s/.test(all[i] ?? '');
    return { file, line, lines, truncated };
  }
}

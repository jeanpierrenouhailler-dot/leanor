import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export class BridgeSecurityError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  public constructor(message: string, code: string, statusCode = 403) {
    super(message);
    this.name = 'BridgeSecurityError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function isLoopbackHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();
  return normalized === '127.0.0.1' || normalized === 'localhost' || normalized === '::1';
}

export function isAllowedLoopbackRequestHost(hostHeader: string | undefined): boolean {
  if (!hostHeader) {
    return true;
  }
  const trimmed = hostHeader.trim().toLowerCase();
  if (!trimmed) {
    return false;
  }
  try {
    const parsed = new URL(`http://${trimmed}`);
    return (
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '[::1]'
    );
  } catch {
    return false;
  }
}

export function isOriginAllowed(
  originHeader: string | undefined,
  allowedOrigins: string[],
  requestHostHeader?: string,
  trustHostMatch = false,
): boolean {
  if (!originHeader) {
    // Non-browser local CLI / native Tauri backend calls without Origin header are allowed only if authenticated
    return true;
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(originHeader);
  } catch {
    return false;
  }

  if (
    parsedOrigin.protocol !== 'http:' &&
    parsedOrigin.protocol !== 'https:' &&
    parsedOrigin.protocol !== 'tauri:'
  ) {
    return false;
  }

  const normalizedOrigin = parsedOrigin.origin;
  if (allowedOrigins.includes(normalizedOrigin)) {
    return true;
  }

  // Allow loopback dev/tauri origins
  if (
    parsedOrigin.hostname === 'localhost' ||
    parsedOrigin.hostname === '127.0.0.1' ||
    parsedOrigin.hostname === '[::1]'
  ) {
    return true;
  }

  // Allow same-host origin only when explicitly behind a trusted reverse proxy
  // (or when the Host itself is loopback).
  if (trustHostMatch && requestHostHeader && parsedOrigin.host === requestHostHeader) {
    return true;
  }

  return false;
}

/**
 * Resolves a target path and guarantees it resides strictly within one of the allowed root directories.
 * Prevents path traversal (`..`), null-byte injection, and symlink escapes.
 */
export function resolveSafePath(targetPath: string, allowedRoots: string[]): string {
  if (!targetPath || targetPath.includes('\0')) {
    throw new BridgeSecurityError('Invalid path characters.', 'INVALID_PATH', 400);
  }

  const normalizedAllowed = allowedRoots.map((root) => {
    const abs = path.resolve(root);
    return fs.existsSync(abs) ? fs.realpathSync(abs) : abs;
  });

  const candidateAbs = path.resolve(targetPath);
  const candidateReal = fs.existsSync(candidateAbs)
    ? fs.realpathSync(candidateAbs)
    : resolveNonExistentWithRealParent(candidateAbs);

  for (const rootReal of normalizedAllowed) {
    if (candidateReal === rootReal || candidateReal.startsWith(rootReal + path.sep)) {
      return candidateReal;
    }
  }

  throw new BridgeSecurityError(
    'Access denied: requested path is outside authorized workspace directories.',
    'PATH_OUTSIDE_ROOT',
    403,
  );
}

/**
 * Resolves a project directory path and guarantees it is a strict descendant
 * of the allowed workspace roots (never an allowed root or protected directory itself).
 */
export function resolveStrictProjectPath(
  targetPath: string,
  allowedRoots: string[],
  protectedRoots: string[] = [],
): string {
  const candidateReal = resolveSafePath(targetPath, allowedRoots);
  const allProtected = [...allowedRoots, ...protectedRoots].map((root) => {
    const abs = path.resolve(root);
    return fs.existsSync(abs) ? fs.realpathSync(abs) : abs;
  });
  for (const protectedReal of allProtected) {
    if (candidateReal === protectedReal) {
      throw new BridgeSecurityError(
        'Access denied: cannot rename or delete a workspace root directory.',
        'WORKSPACE_ROOT_PROTECTED',
        403,
      );
    }
  }
  return candidateReal;
}

/**
 * Resolves a relative file path inside an already-validated project root.
 */
export function resolveSafeRelativePath(projectRoot: string, relativePath: string): string {
  if (!relativePath || relativePath.includes('\0') || path.isAbsolute(relativePath)) {
    throw new BridgeSecurityError('Relative path is invalid.', 'INVALID_RELATIVE_PATH', 400);
  }
  const combined = path.resolve(projectRoot, relativePath);
  return resolveSafePath(combined, [projectRoot]);
}

function resolveNonExistentWithRealParent(candidateAbs: string): string {
  const parent = path.dirname(candidateAbs);
  const base = path.basename(candidateAbs);
  if (fs.existsSync(parent)) {
    return path.join(fs.realpathSync(parent), base);
  }
  return candidateAbs;
}

export interface SessionTokenRecord {
  tokenHash: Buffer;
  expiresAtMs: number;
  issuedAtMs: number;
}

/**
 * Ephemeral in-memory Bearer token manager with TTL and constant-time comparison.
 */
export class SessionTokenManager {
  private readonly tokens = new Map<string, SessionTokenRecord>();
  private readonly ttlMs: number;
  private readonly maxActiveTokens: number;

  public constructor(ttlMs = 30 * 60 * 1000, maxActiveTokens = 500) {
    this.ttlMs = ttlMs;
    this.maxActiveTokens = Math.max(1, maxActiveTokens);
  }

  public issueToken(): { token: string; expiresAt: string } {
    this.pruneExpired();
    if (this.tokens.size >= this.maxActiveTokens) {
      let oldestId: string | null = null;
      let oldestIssued = Infinity;
      for (const [id, rec] of this.tokens.entries()) {
        if (rec.issuedAtMs < oldestIssued) {
          oldestIssued = rec.issuedAtMs;
          oldestId = id;
        }
      }
      if (oldestId) {
        this.tokens.delete(oldestId);
      }
    }
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token, 'utf8').digest();
    const now = Date.now();
    const expiresAtMs = now + this.ttlMs;
    const id = crypto.randomBytes(8).toString('hex');
    this.tokens.set(id, { tokenHash, issuedAtMs: now, expiresAtMs });
    return { token, expiresAt: new Date(expiresAtMs).toISOString() };
  }

  public verifyBearerHeader(authHeader: string | undefined): boolean {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return false;
    }
    const rawToken = authHeader.slice('Bearer '.length).trim();
    return this.verifyRawToken(rawToken);
  }

  public verifyRawToken(rawToken: string): boolean {
    if (!rawToken || rawToken.length < 32) {
      return false;
    }
    this.pruneExpired();
    const candidateHash = crypto.createHash('sha256').update(rawToken, 'utf8').digest();
    for (const record of this.tokens.values()) {
      if (
        record.expiresAtMs > Date.now() &&
        crypto.timingSafeEqual(candidateHash, record.tokenHash)
      ) {
        return true;
      }
    }
    return false;
  }

  public revokeAll(): void {
    this.tokens.clear();
  }

  public get activeCount(): number {
    this.pruneExpired();
    return this.tokens.size;
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [id, record] of this.tokens.entries()) {
      if (record.expiresAtMs <= now) {
        this.tokens.delete(id);
      }
    }
  }
}

/**
 * Validates CLI arguments passed to child processes without shell interpolation.
 */
export function assertSafeProcessArgs(args: string[]): void {
  for (const arg of args) {
    if (arg.includes('\0') || /[\r\n]/.test(arg)) {
      throw new BridgeSecurityError('Unsafe process argument rejected.', 'UNSAFE_PROCESS_ARG', 400);
    }
  }
}

/**
 * Redacts potential secrets and user home paths before writing bridge logs.
 */
export function sanitizeLogMessage(input: string): string {
  const homeDir = os.homedir();
  let output = input
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/[a-f0-9]{48,}/gi, '[REDACTED_TOKEN]');
  if (homeDir && homeDir.length > 1) {
    output = output.split(homeDir).join('~');
  }
  return output.slice(0, 800);
}

/**
 * Tracks projects explicitly trusted by the user for Lean LSP execution.
 * Isolated demonstration projects are pre-trusted; external projects require explicit approval.
 */
export class WorkspaceTrustRegistry {
  private readonly demoPaths = new Set<string>();
  private readonly userTrustedPaths = new Set<string>();

  public constructor(demoProjectPath?: string) {
    if (demoProjectPath) {
      const abs = path.resolve(demoProjectPath);
      this.demoPaths.add(fs.existsSync(abs) ? fs.realpathSync(abs) : abs);
    }
  }

  public isTrusted(resolvedProjectPath: string): boolean {
    return (
      this.demoPaths.has(resolvedProjectPath) || this.userTrustedPaths.has(resolvedProjectPath)
    );
  }

  public getTrustStatus(
    resolvedProjectPath: string,
  ): 'trusted-demo' | 'trusted-user' | 'untrusted' {
    if (this.demoPaths.has(resolvedProjectPath)) {
      return 'trusted-demo';
    }
    if (this.userTrustedPaths.has(resolvedProjectPath)) {
      return 'trusted-user';
    }
    return 'untrusted';
  }

  public trustProject(resolvedProjectPath: string): void {
    this.userTrustedPaths.add(resolvedProjectPath);
  }

  public revokeTrust(resolvedProjectPath: string): void {
    this.userTrustedPaths.delete(resolvedProjectPath);
  }
}

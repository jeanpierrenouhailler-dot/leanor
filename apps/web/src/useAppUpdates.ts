import { useCallback, useEffect, useRef, useState } from 'react';
import packageJson from '../../../package.json';
import { getTauriInternals } from './releasePage';

const LATEST_RELEASE_API =
  'https://api.github.com/repos/jeanpierrenouhailler-dot/leanor/releases/latest';

export const APP_VERSION = packageJson.version;

export type AppUpdateStatus =
  | { status: 'checking' | 'up-to-date' | 'ahead' | 'error' }
  | { status: 'available'; version: string };

function parseVersion(version: string): [number, number, number] {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.exec(version);
  if (!match) {
    throw new Error(`Unsupported release version: ${version}`);
  }

  const parts: [number, number, number] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (parts.some((part) => !Number.isSafeInteger(part))) {
    throw new Error(`Unsupported release version: ${version}`);
  }
  return parts;
}

function normalizeReleaseVersion(version: string): string {
  const [major, minor, patch] = parseVersion(version);
  return `v${major}.${minor}.${patch}`;
}

export function compareVersions(candidate: string, baseline: string): number {
  const left = parseVersion(candidate);
  const right = parseVersion(baseline);
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) {
      return left[index] > right[index] ? 1 : -1;
    }
  }
  return 0;
}

async function fetchLatestReleaseVersion(signal: AbortSignal): Promise<string> {
  const internals = getTauriInternals();
  if (internals) {
    const tag = await internals.invoke('get_latest_release');
    if (typeof tag !== 'string') {
      throw new Error('GitHub CLI returned a release without a valid tag.');
    }
    return normalizeReleaseVersion(tag);
  }

  const response = await fetch(LATEST_RELEASE_API, {
    headers: { Accept: 'application/vnd.github+json' },
    signal,
  });
  if (!response.ok) {
    throw new Error(`GitHub returned ${response.status} while checking releases.`);
  }

  const release: unknown = await response.json();
  if (
    typeof release !== 'object' ||
    release === null ||
    !('tag_name' in release) ||
    typeof release.tag_name !== 'string'
  ) {
    throw new Error('GitHub returned a release without a valid tag.');
  }

  return normalizeReleaseVersion(release.tag_name);
}

export function useAppUpdates() {
  const [status, setStatus] = useState<AppUpdateStatus>({ status: 'checking' });
  const activeRequest = useRef<AbortController | null>(null);
  const requestId = useRef(0);

  const checkForUpdates = useCallback(async () => {
    requestId.current += 1;
    const currentRequestId = requestId.current;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setStatus({ status: 'checking' });

    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const latestVersion = await fetchLatestReleaseVersion(controller.signal);
      if (currentRequestId !== requestId.current) {
        return;
      }

      const comparison = compareVersions(latestVersion, APP_VERSION);
      setStatus(
        comparison > 0
          ? { status: 'available', version: latestVersion }
          : { status: comparison < 0 ? 'ahead' : 'up-to-date' },
      );
    } catch {
      if (currentRequestId === requestId.current) {
        setStatus({ status: 'error' });
      }
    } finally {
      clearTimeout(timeout);
      if (activeRequest.current === controller) {
        activeRequest.current = null;
      }
    }
  }, []);

  useEffect(() => {
    void checkForUpdates();
    return () => {
      requestId.current += 1;
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, [checkForUpdates]);

  return { appVersion: APP_VERSION, status, checkForUpdates };
}

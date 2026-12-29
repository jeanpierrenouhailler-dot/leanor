// @vitest-environment jsdom

import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { APP_VERSION, compareVersions, useAppUpdates } from '../../apps/web/src/useAppUpdates';

const [major, minor, patch] = APP_VERSION.split('.').map(Number);
const NEWER_TAG = `v${major}.${minor}.${patch + 1}`;

function releaseResponse(tagName: string) {
  return {
    ok: true,
    json: async () => ({ tag_name: tagName }),
  };
}

describe('application update checks', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
  });

  it('compares numeric version components rather than strings', () => {
    expect(compareVersions('v0.10.0', '0.9.9')).toBe(1);
    expect(compareVersions('0.3.1', 'v0.3.1')).toBe(0);
    expect(compareVersions('0.3.0', '0.3.1')).toBe(-1);
    expect(() => compareVersions('latest', APP_VERSION)).toThrow('Unsupported release version');
  });

  it('announces a newer release and offers manual rechecks', async () => {
    const fetchMock = vi.fn().mockResolvedValue(releaseResponse(NEWER_TAG));
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useAppUpdates());

    await waitFor(() =>
      expect(result.current.status).toEqual({ status: 'available', version: NEWER_TAG }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.checkForUpdates();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('reads the public GitHub API on the desktop too, without a native command', async () => {
    const invoke = vi.fn();
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      value: { invoke },
    });
    const fetchMock = vi.fn().mockResolvedValue(releaseResponse(NEWER_TAG));
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useAppUpdates());

    await waitFor(() =>
      expect(result.current.status).toEqual({ status: 'available', version: NEWER_TAG }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.github.com/repos/jeanpierrenouhailler-dot/leanor/releases/latest',
      expect.objectContaining({ headers: { Accept: 'application/vnd.github+json' } }),
    );
    expect(invoke).not.toHaveBeenCalled();
  });

  it('reports the current release and surfaces failed checks', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(releaseResponse(APP_VERSION)));
    const { result, rerender } = renderHook(() => useAppUpdates());
    await waitFor(() => expect(result.current.status).toEqual({ status: 'up-to-date' }));

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    await act(async () => {
      await result.current.checkForUpdates();
    });
    rerender();
    expect(result.current.status).toEqual({ status: 'error' });
  });
});

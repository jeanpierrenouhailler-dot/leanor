export const RELEASE_PAGE_URL =
  'https://github.com/jeanpierrenouhailler-dot/leanor/releases/latest';

export interface TauriInternals {
  invoke: (command: string) => Promise<unknown>;
}

export function getTauriInternals(): TauriInternals | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return (window as Window & { __TAURI_INTERNALS__?: TauriInternals }).__TAURI_INTERNALS__ ?? null;
}

export async function openReleasePage(): Promise<void> {
  const internals = getTauriInternals();

  if (internals) {
    await internals.invoke('open_release_page');
    return;
  }

  const link = document.createElement('a');
  link.href = RELEASE_PAGE_URL;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.append(link);
  link.click();
  link.remove();
}

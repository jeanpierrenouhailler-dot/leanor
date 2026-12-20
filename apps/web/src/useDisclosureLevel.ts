import { useState } from 'react';
import type { DisclosureLevel } from '@lvl/visualizations';

const STORAGE_KEY = 'lvl.disclosureLevel';
export const DISCLOSURE_LEVELS: DisclosureLevel[] = ['discovery', 'intermediate', 'expert'];

/** Amount of detail wanted by the reader, shared by the pages and remembered. */
export function useDisclosureLevel(): [DisclosureLevel, (level: DisclosureLevel) => void] {
  const [level, setLevel] = useState<DisclosureLevel>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return DISCLOSURE_LEVELS.find((item) => item === saved) ?? 'intermediate';
    } catch {
      return 'intermediate';
    }
  });
  const change = (next: DisclosureLevel) => {
    setLevel(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage error
    }
  };
  return [level, change];
}

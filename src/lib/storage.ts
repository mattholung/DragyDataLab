import type { StoredRunEntry } from './types';

const STORAGE_KEY = 'dragy-data-lab-garage';
const MAX_ENTRIES = 10;

export function loadGarageEntries(): StoredRunEntry[] {
  if (typeof window === 'undefined') {
    return [];
  }

  const rawValue = window.localStorage.getItem(STORAGE_KEY);
  if (!rawValue) {
    return [];
  }

  try {
    const parsed = JSON.parse(rawValue) as StoredRunEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGarageEntry(entry: StoredRunEntry): StoredRunEntry[] {
  const nextEntries = [
    entry,
    ...loadGarageEntries().filter((candidate) => candidate.raw !== entry.raw && candidate.fileName !== entry.fileName),
  ].slice(0, MAX_ENTRIES);

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextEntries));
  return nextEntries;
}

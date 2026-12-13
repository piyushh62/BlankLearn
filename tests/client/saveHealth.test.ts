import { beforeEach, describe, expect, it } from 'vitest';
import { buildFullBackup } from '../../src/client/backup';
import {
  currentSaveProblem,
  forgetWrite,
  oversizeKind,
  persist,
  problemOf,
  reportOversize,
  resetSaveHealth,
  retryUnsaved,
  unsavedEntries
} from '../../src/client/saveHealth';

function memoryStore() {
  const data = new Map<string, string>();
  let full = false;
  return {
    data,
    setFull(value: boolean) {
      full = value;
    },
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem(k: string, v: string) {
      if (full) throw new DOMException('full', 'QuotaExceededError');
      data.set(k, v);
    },
    removeItem: (k: string) => void data.delete(k)
  };
}

beforeEach(() => resetSaveHealth());

describe('saveHealth (#193)', () => {
  it('tells a full quota from a blocked browser', () => {
    expect(problemOf(new DOMException('x', 'QuotaExceededError'))).toBe('quota');
    expect(problemOf(new DOMException('x', 'SecurityError'))).toBe('blocked');
    expect(problemOf(new Error('x'))).toBe('blocked');
  });

  it('reports a refused write, keeps it for a backup, and retries the latest value', () => {
    const store = memoryStore();
    store.setFull(true);
    let saved = 0;
    expect(persist('blanklearn:v1', () => 'one', () => (saved += 1), store)).toBe(false);
    expect(persist('blanklearn:v1', () => 'two', () => (saved += 1), store)).toBe(false);
    expect(currentSaveProblem()).toBe('quota');
    expect(unsavedEntries()).toEqual({ 'blanklearn:v1': 'two' });
    expect(JSON.parse(buildFullBackup(new Date(0), store, unsavedEntries())).entries).toEqual({ 'blanklearn:v1': 'two' });

    expect(retryUnsaved(store)).toBe(false);
    store.setFull(false);
    expect(retryUnsaved(store)).toBe(true);
    expect(store.data.get('blanklearn:v1')).toBe('two');
    expect(saved).toBe(1);
    expect(currentSaveProblem()).toBeNull();
  });

  it('classifies an oversize marker and names the kind of item (D3)', () => {
    expect(problemOf(new DOMException('x', 'OversizeJournal'))).toBe('oversize');
    reportOversize('blanklearn:notes:v1');
    expect(currentSaveProblem()).toBe('oversize');
    expect(oversizeKind()).toBe('note');
    reportOversize('blanklearn:set:v1:abc12345');
    // Mixed kinds fall back to the generic word.
    expect(oversizeKind()).toBe('item');
    // A successful later write does not clear the oversize report...
    const store = memoryStore();
    expect(persist('blanklearn:settings:v1', () => '{}', undefined, store)).toBe(true);
    expect(currentSaveProblem()).toBe('oversize');
    // ...but pressing Retry acknowledges it, with nothing pending to save.
    expect(retryUnsaved(store)).toBe(true);
    expect(currentSaveProblem()).toBeNull();
    expect(oversizeKind()).toBeNull();
  });

  it('Retry clears a quota banner that replaced an oversize one once nothing is pending', () => {
    reportOversize('blanklearn:notes:v1');
    expect(currentSaveProblem()).toBe('oversize');
    const store = memoryStore();
    store.setFull(true);
    // A later refusal replaces the oversize banner with a quota one.
    expect(persist('blanklearn:settings:v1', () => '{}', undefined, store)).toBe(false);
    expect(currentSaveProblem()).toBe('quota');

    store.setFull(false);
    expect(retryUnsaved(store)).toBe(true);
    expect(store.data.get('blanklearn:settings:v1')).toBe('{}');
    // Nothing is left waiting, so the quota banner clears too, not only an
    // oversize one.
    expect(currentSaveProblem()).toBeNull();
    expect(oversizeKind()).toBeNull();
  });

  it('Retry keeps the banner while a write is still pending', () => {
    reportOversize('blanklearn:notes:v1');
    const store = memoryStore();
    store.setFull(true);
    expect(persist('blanklearn:settings:v1', () => '{}', undefined, store)).toBe(false);
    expect(currentSaveProblem()).toBe('quota');

    // Still full: nothing lands, so the banner stays up.
    expect(retryUnsaved(store)).toBe(false);
    expect(currentSaveProblem()).toBe('quota');
    expect(oversizeKind()).toBe('note');
    expect(unsavedEntries()).toEqual({ 'blanklearn:settings:v1': '{}' });
  });

  it('reports no storage as blocked, and forgets a write whose data was deleted', () => {
    expect(persist('blanklearn:recent:v1', () => '[]', undefined, null)).toBe(false);
    expect(currentSaveProblem()).toBe('blocked');
    forgetWrite('blanklearn:recent:v1');
    expect(currentSaveProblem()).toBeNull();
    expect(unsavedEntries()).toEqual({});
  });
});

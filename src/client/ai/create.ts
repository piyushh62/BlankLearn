/**
 * The old Make with AI screen's saved creations (`blanklearn:create:v2`,
 * plus the v1 single creation before it). The screen itself is gone — Ask
 * AI makes material now, through its quick-make chips and tools — but these
 * creations must stay reachable: Ask AI migrates each one into a chat once
 * (see migrateCreations in conversations.ts), and backups still validate
 * and carry these keys so an old backup restores into that same migration.
 * Pure apart from load/save.
 */

import { clientStorage } from '../clientStorage';
import { folderIdOf } from '../folders';
import type { ChatTurn } from './providers';
import type { SaveResult } from './conversations';

export const CREATE_KEY = 'blanklearn:create:v1';
export const CREATIONS_KEY = 'blanklearn:create:v2';
export const MAX_CREATIONS = 40;
/** About 900 K UTF-16 characters: creations are small task artifacts. */
export const MAX_CREATIONS_CHARS = 900_000;

/** The kinds saved by the old Make screen; kept so old creations still open. */
export type CreateKind = 'complete' | 'flashcards' | 'questions' | 'notes' | 'tricks';

export const KINDS: ReadonlyArray<{ id: CreateKind; label: string; hint: string; makesCards: boolean }> = [
  { id: 'complete', label: 'Complete study set', hint: 'Notes and cards checked for every mode', makesCards: false },
  { id: 'flashcards', label: 'Flashcards', hint: 'Term and definition cards', makesCards: true },
  { id: 'questions', label: 'Practice questions', hint: 'Question and answer cards', makesCards: true },
  { id: 'notes', label: 'Study notes', hint: 'Notes that become a fill-in-the-blank set', makesCards: false },
  { id: 'tricks', label: 'Memory tricks', hint: 'Mnemonics and images for hard ideas', makesCards: false }
];

/** One thing a saved creation asked for. */
export type MakePart = 'notes' | 'cards' | 'quiz' | 'slides' | 'tricks';

export const MAKE_PARTS: readonly MakePart[] = ['notes', 'cards', 'quiz', 'slides', 'tricks'];

export const PART_LABELS: Record<MakePart, string> = {
  notes: 'Notes',
  cards: 'Flashcards',
  quiz: 'Quiz',
  slides: 'Presentation',
  tricks: 'Memory tricks'
};

/** The parts an old single-kind creation asked for. */
export function partsForKind(kind: CreateKind): MakePart[] {
  switch (kind) {
    case 'complete':
      return ['notes', 'cards', 'quiz'];
    case 'flashcards':
    case 'questions':
      return ['cards'];
    case 'notes':
      return ['notes'];
    case 'tricks':
      return ['tricks'];
  }
}

export const COUNTS = [10, 20, 40] as const;

export function kindInfo(kind: CreateKind) {
  return KINDS.find((k) => k.id === kind) ?? (KINDS[0] as (typeof KINDS)[number]);
}

export type CreateState = {
  /** Kept for saves written by the old screen; new creations set it from their parts. */
  kind: CreateKind;
  count: number;
  topic: string;
  setId: string | null;
  /** The note this creation starts from, if any. */
  noteId?: string | null;
  /** The quiz this creation starts from, if any. */
  quizId?: string | null;
  /** The presentation this creation starts from, if any. */
  deckId?: string | null;
  /** What was asked for; absent in older saves, where the kind says it. */
  parts?: MakePart[];
  folderId?: string | null;
  /** The title the learner gave the result, when they changed it. */
  title?: string;
  /** The creation's conversation: the request, the result, then any refinements. */
  turns: ChatTurn[];
};

/** The parts a state asks for, falling back to its kind for older saves. */
export function partsOf(state: Pick<CreateState, 'parts' | 'kind'>): MakePart[] {
  const parts = (state.parts ?? []).filter((p) => MAKE_PARTS.includes(p));
  return parts.length ? [...new Set(parts)] : partsForKind(state.kind);
}

export const EMPTY_CREATE: CreateState = {
  kind: 'complete',
  count: 20,
  topic: '',
  setId: null,
  noteId: null,
  quizId: null,
  deckId: null,
  parts: ['notes', 'cards', 'quiz', 'slides'],
  folderId: null,
  title: '',
  turns: []
};

const MAX_TURNS = 20;
const MAX_CHARS = 60_000;

export function parseCreate(raw: string | null): CreateState {
  try {
    const v: unknown = raw ? JSON.parse(raw) : null;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return { ...EMPTY_CREATE };
    const r = v as Record<string, unknown>;
    const kind = KINDS.some((k) => k.id === r.kind) ? (r.kind as CreateKind) : EMPTY_CREATE.kind;
    const count = COUNTS.includes(r.count as (typeof COUNTS)[number]) ? (r.count as number) : EMPTY_CREATE.count;
    const turns = Array.isArray(r.turns)
      ? r.turns
          .filter(
            (t): t is ChatTurn =>
              Boolean(t) && typeof t === 'object' && (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string'
          )
          .map((t) => ({ role: t.role, content: t.content.slice(0, MAX_CHARS) }))
          .slice(-MAX_TURNS)
      : [];
    // Older saves carry modes and no parts; the kind alone says what was asked for.
    const savedParts = Array.isArray(r.parts) ? r.parts.filter((p): p is MakePart => MAKE_PARTS.includes(p as MakePart)) : [];
    return {
      kind,
      count,
      topic: typeof r.topic === 'string' ? r.topic.slice(0, 20_000) : '',
      setId: folderIdOf(r.setId),
      noteId: folderIdOf(r.noteId),
      quizId: folderIdOf(r.quizId),
      deckId: folderIdOf(r.deckId),
      parts: savedParts.length ? savedParts : partsForKind(kind),
      folderId: folderIdOf(r.folderId),
      title: typeof r.title === 'string' ? r.title.slice(0, 120) : '',
      turns
    };
  } catch {
    return { ...EMPTY_CREATE };
  }
}

/** One creation in the recent list, with the state needed to reopen it. */
export type Creation = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  state: CreateState;
};

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function storage(): Store | null {
  return clientStorage;
}

const isId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/i.test(v);

export function creationTitle(state: CreateState): string {
  const topic = state.topic.trim().split('\n')[0]?.replace(/\s+/g, ' ').slice(0, 60) ?? '';
  if (topic) return topic;
  const parts = partsOf(state).map((p) => PART_LABELS[p]);
  return parts.length ? parts.join(', ') : kindInfo(state.kind).label;
}

function parseCreation(value: unknown): Creation | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (!isId(v.id) || typeof v.title !== 'string' || typeof v.createdAt !== 'number' || typeof v.updatedAt !== 'number') return null;
  const state = parseCreate(JSON.stringify(v.state ?? null));
  return {
    id: v.id,
    title: v.title.replace(/\s+/g, ' ').trim().slice(0, 80) || creationTitle(state),
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
    state
  };
}

/** Read a v2 creation list; with no v2 key, a v1 creation becomes the first entry. */
export function parseCreations(raw: string | null, legacyRaw: string | null = null): Creation[] {
  if (raw !== null) {
    try {
      const value: unknown = JSON.parse(raw);
      if (!Array.isArray(value)) return [];
      return value
        .map(parseCreation)
        .filter((c): c is Creation => Boolean(c))
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, MAX_CREATIONS);
    } catch {
      return [];
    }
  }
  if (!legacyRaw) return [];
  const state = parseCreate(legacyRaw);
  if (!state.turns.length && !state.topic.trim() && !state.setId && !state.noteId) return [];
  const at = Date.now();
  return [{ id: 'legacy', title: creationTitle(state), createdAt: at, updatedAt: at, state }];
}

export function loadCreations(store: Store | null = storage()): Creation[] {
  try {
    const raw = store?.getItem(CREATIONS_KEY) ?? null;
    const creations = parseCreations(raw, raw === null ? (store?.getItem(CREATE_KEY) ?? null) : null);
    if (raw === null && creations.length) {
      const saved = saveCreations(creations, store);
      if (saved.ok) store?.removeItem(CREATE_KEY);
    }
    return creations;
  } catch {
    return [];
  }
}

export function saveCreations(creations: readonly Creation[], store: Store | null = storage()): SaveResult {
  const text = JSON.stringify(creations);
  const bytes = text.length * 2;
  if (text.length > MAX_CREATIONS_CHARS) {
    return {
      ok: false,
      bytes,
      error: `This would use about ${formatBytes(bytes)}, more than the ${formatBytes(MAX_CREATIONS_CHARS * 2)} creation limit. Delete an old creation.`
    };
  }
  try {
    if (!store) throw new Error('no storage');
    store.setItem(CREATIONS_KEY, text);
    return { ok: true, bytes };
  } catch {
    return { ok: false, bytes, error: `The browser could not save about ${formatBytes(bytes)} of creations. Delete an old creation.` };
  }
}

/** Forget the saved creations once Ask AI holds them as chats (best effort). */
export function clearCreations(store: Store | null = storage()): void {
  try {
    store?.removeItem(CREATIONS_KEY);
    store?.removeItem(CREATE_KEY);
  } catch {
    // A blocked store keeps the keys; the deterministic chat ids in
    // migrateCreations stop a second copy being made from them.
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
